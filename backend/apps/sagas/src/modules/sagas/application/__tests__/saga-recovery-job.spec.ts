import { PlatformErrorCode } from '@contracts/platform';
import { JobScheduleKind } from '@platform/kernel';
import {
  FixedClock,
  FixedRandomSource,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { LoggerPort } from '@platform/observability';
import { SagaError, SagaErrorCode } from '../saga-error.ts';
import { SagaSettings } from '../saga-settings.ts';
import { SagaInstance } from '../saga-instance.ts';
import { SagaRecoveryJob } from '../saga-recovery-job.ts';
import {
  SagaJob,
  SagaStatus,
  StepDirection,
  StepStatus,
} from '../../domain/saga.enum.ts';
import { InMemorySagaStore } from '../../__tests__/utils/stores/in-memory-saga-store.ts';
import { SagaInstanceBuilder } from '../../__tests__/utils/saga-instance-builder.ts';
import { RpcOutcome } from '@platform/primitives';
import {
  CrashingSagaStore,
  FakeParticipant,
  ProcessDied,
  SagaEngineKit,
  ThreeStepSaga,
} from '../../__tests__/utils/index.ts';

const clock = new FixedClock();
const ids = new SequentialIdGenerator();
const sagas = SagaInstanceBuilder.using(clock, ids);

const NOW = clock.now();

/** Test engine: responds based on the saga id and counts the resumes. */
class ScriptedEngine {
  readonly resumed: string[] = [];
  private readonly outcomes = new Map<string, Error>();

  fail(sagaId: string, error: Error): void {
    this.outcomes.set(sagaId, error);
  }

  types(): readonly string[] {
    return [sagas.aSaga().build().type];
  }

  async resume(sagaId: string): Promise<SagaInstance> {
    this.resumed.push(sagaId);
    const error = this.outcomes.get(sagaId);
    if (error !== undefined) {
      throw error;
    }
    return sagas.aSaga().with({ id: sagaId }).build();
  }

  recover(sagaId: string): Promise<SagaInstance> {
    return this.resume(sagaId);
  }
}

/** Store that remembers which limit it was queried with. */
class RecordingStore extends InMemorySagaStore {
  readonly limits: number[] = [];

  override async findRecoverable(
    now: Date,
    limit: number,
    types: readonly string[] | null,
  ): Promise<SagaInstance[]> {
    this.limits.push(limit);
    return super.findRecoverable(now, limit, types);
  }
}

/** Store that remembers which instances it scoped before resuming them. */
class ScopeRecordingStore extends InMemorySagaStore {
  readonly seen: string[] = [];

  override runIn<T>(
    instance: SagaInstance,
    body: () => Promise<T>,
  ): Promise<T> {
    this.seen.push(instance.id);
    return body();
  }
}

/** In-memory log of the error messages. */
class RecordingLogger extends LoggerPort {
  readonly errors: { message: string; fields?: Record<string, unknown> }[] = [];

  readonly others: string[] = [];

  override debug(message: string): void {
    this.others.push(message);
  }

  override info(message: string): void {
    this.others.push(message);
  }

  override warn(message: string): void {
    this.others.push(message);
  }

  override child(): LoggerPort {
    return this;
  }
  override error(message: string, fields?: Record<string, unknown>): void {
    this.errors.push({ message, fields });
  }
}

function settings(extra: { recoveryBatchSize?: number } = {}): SagaSettings {
  return new SagaSettings(
    { owner: 'node-b', leaseMs: 60_000, maxStepDurationMs: 1_000, ...extra },
    new FixedRandomSource([0.5]),
  );
}

/** An overdue saga that the job must resume, in `Running` with an expired lease. */
function expiredSaga(id: string): SagaInstance {
  return sagas
    .aSaga()
    .with({
      id,
      leaseToken: 'node-a:1',
      leaseUntil: new Date(NOW.getTime() - 1),
    })
    .build();
}

describe('SagaRecoveryJob', () => {
  it('a failure in one saga is recorded and the batch continues with the others', async () => {
    const store = new InMemorySagaStore();
    await store.create(expiredSaga('good'));
    await store.create(expiredSaga('ghost'));
    const engine = new ScriptedEngine();
    engine.fail(
      'ghost',
      new SagaError(SagaErrorCode.UnknownDefinition, 'no saga registered'),
    );
    const job = new SagaRecoveryJob({
      sagas: engine,
      store,
      settings: settings(),
      clock: new FixedClock(NOW),
    });

    const report = await job.runOnce(10);

    expect(report.resumed).toEqual(['good']);
    expect(report.failed).toEqual([
      {
        sagaId: 'ghost',
        errorCode: SagaErrorCode.UnknownDefinition,
        detail: expect.stringContaining(SagaErrorCode.UnknownDefinition),
      },
    ]);
  });

  it('an unexpected error yields PLATFORM.INTERNAL.UNEXPECTED and is logged', async () => {
    const store = new InMemorySagaStore();
    await store.create(expiredSaga('s1'));
    const engine = new ScriptedEngine();
    engine.fail('s1', new Error('boom'));
    const logger = new RecordingLogger();
    const job = new SagaRecoveryJob({
      sagas: engine,
      store,
      settings: settings(),
      clock: new FixedClock(NOW),
      logger,
    });

    const report = await job.runOnce(10);

    expect(logger.errors).toEqual([
      {
        message: 'saga recovery failed',
        fields: expect.objectContaining({
          sagaId: 's1',
          errorCode: PlatformErrorCode.InternalUnexpected,
        }),
      },
    ]);
    expect(report.failed).toEqual([
      {
        sagaId: 's1',
        errorCode: PlatformErrorCode.InternalUnexpected,
        detail: 'Error: boom',
      },
    ]);
  });

  it('a PlatformError keeps its code in the failure', async () => {
    const store = new InMemorySagaStore();
    await store.create(expiredSaga('s1'));
    const engine = new ScriptedEngine();
    engine.fail(
      's1',
      new SagaError(SagaErrorCode.InvalidState, 'not runnable'),
    );
    const job = new SagaRecoveryJob({
      sagas: engine,
      store,
      settings: settings(),
      clock: new FixedClock(NOW),
    });

    const report = await job.runOnce(10);

    expect(report.failed[0]?.errorCode).toBe(SagaErrorCode.InvalidState);
    expect(report.failed[0]?.errorCode).not.toBe(
      PlatformErrorCode.InternalUnexpected,
    );
  });

  it('skips contention without recording a failure or an error', async () => {
    const store = new InMemorySagaStore();
    await store.create(expiredSaga('busy'));
    const engine = new ScriptedEngine();
    engine.fail(
      'busy',
      new SagaError(SagaErrorCode.LeaseNotAcquired, 'leased elsewhere'),
    );
    const logger = new RecordingLogger();
    const job = new SagaRecoveryJob({
      sagas: engine,
      store,
      settings: settings(),
      clock: new FixedClock(NOW),
      logger,
    });

    const report = await job.runOnce(10);

    expect(report).toEqual({ resumed: [], failed: [] });
    expect(logger.errors).toEqual([]);
  });

  it('run uses settings.recoveryBatchSize as the limit', async () => {
    const store = new RecordingStore();
    const job = new SagaRecoveryJob({
      sagas: new ScriptedEngine(),
      store,
      settings: settings({ recoveryBatchSize: 7 }),
      clock: new FixedClock(NOW),
    });

    await job.run();

    expect(store.limits).toEqual([7]);
  });

  it('the store scopes each recovered instance before resuming it', async () => {
    const store = new ScopeRecordingStore();
    await store.create(expiredSaga('a'));
    await store.create(expiredSaga('b'));
    const engine = new ScriptedEngine();
    const job = new SagaRecoveryJob({
      sagas: engine,
      store,
      settings: settings(),
      clock: new FixedClock(NOW),
    });

    const report = await job.runOnce(10);

    expect(store.seen).toEqual(['a', 'b']);
    expect(engine.resumed).toEqual(['a', 'b']);
    expect(report.resumed).toEqual(['a', 'b']);
  });

  it('resumes only the sagas of the types its manager runs, and nothing without one', async () => {
    const store = new InMemorySagaStore();
    await store.create(expiredSaga('mine'));
    await store.create(
      sagas
        .aSaga()
        .with({
          id: 'theirs',
          type: 'another.saga',
          leaseUntil: new Date(NOW.getTime() - 1),
        })
        .build(),
    );
    const engine = new ScriptedEngine();
    const idle = new ScriptedEngine();
    idle.types = () => [];

    const report = await new SagaRecoveryJob({
      sagas: engine,
      store,
      settings: settings(),
      clock: new FixedClock(NOW),
    }).runOnce(10);
    const nothing = await new SagaRecoveryJob({
      sagas: idle,
      store,
      settings: settings(),
      clock: new FixedClock(NOW),
    }).runOnce(10);

    expect(report.resumed).toEqual(['mine']);
    expect(nothing).toEqual({ resumed: [], failed: [] });
    expect(idle.resumed).toEqual([]);
  });

  it('is scheduled every 5 seconds with its enum name', () => {
    const job = new SagaRecoveryJob({
      sagas: new ScriptedEngine(),
      store: new InMemorySagaStore(),
      settings: settings(),
      clock: new FixedClock(NOW),
    });

    expect(job.name).toBe(SagaJob.Recovery);
    expect(job.schedule).toMatchObject({
      kind: JobScheduleKind.Interval,
      everyMs: 5_000,
    });
  });
});

/** Beyond the default 30 s lease: the crashed process no longer renews it. */
const LEASE_EXPIRED_MS = 30_001;

/** Engine of the first run: the crash store decides at which step the process dies. */
function crashingKit(participant: FakeParticipant, store: CrashingSagaStore) {
  return new SagaEngineKit({
    invoker: participant,
    definitions: [new ThreeStepSaga()],
    store,
    owner: 'node-a',
  });
}

describe('SagaRecoveryJob sweeping in the service that owns the saga log', () => {
  const ABANDONED_AFTER_MS = 300_000;

  function sweeper(kit: SagaEngineKit): SagaRecoveryJob {
    return new SagaRecoveryJob({
      sagas: kit.sagasService(),
      store: kit.store,
      settings: kit.settings,
      clock: kit.clock,
      abandonedAfterMs: ABANDONED_AFTER_MS,
    });
  }

  it('leaves a saga whose lease expired less than the grace period ago to its owner', async () => {
    const participant = new FakeParticipant();
    const store = new CrashingSagaStore();
    const kit = crashingKit(participant, store);
    store.crashAfterDispatch(1);
    await expect(
      kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's1' }),
    ).rejects.toBeInstanceOf(ProcessDied);

    kit.clock.advance(LEASE_EXPIRED_MS);
    const report = await sweeper(kit).runOnce(10);

    expect(report.resumed).toEqual([]);
    expect((await kit.store.get('s1'))?.status).toBe(SagaStatus.Running);
    expect(participant.removes()).toEqual([]);
  });

  it('undoes a saga of any type abandoned past the grace period, from its log', async () => {
    const participant = new FakeParticipant();
    const store = new CrashingSagaStore();
    const kit = crashingKit(participant, store);
    store.crashAfterDispatch(1);
    await expect(
      kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's1' }),
    ).rejects.toBeInstanceOf(ProcessDied);

    kit.clock.advance(LEASE_EXPIRED_MS + ABANDONED_AFTER_MS);
    const report = await sweeper(kit).runOnce(10);

    const saga = await kit.store.get('s1');
    expect(report.resumed).toEqual(['s1']);
    expect(saga?.status).toBe(SagaStatus.Compensated);
    expect(saga?.lastErrorCode).toBe(SagaErrorCode.Abandoned);
    expect(participant.removes()).toEqual(['b.remove.v1', 'a.remove.v1']);
    expect(participant.liveResources).toBe(0);
  });
});

describe('SagaRecoveryJob after the process crashes', () => {
  it('resumes a saga that died after dispatching the step, with the same key and a single effect', async () => {
    const participant = new FakeParticipant();
    const store = new CrashingSagaStore();
    const kit = crashingKit(participant, store);
    store.crashAfterDispatch(1);

    await expect(
      kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's1' }),
    ).rejects.toBeInstanceOf(ProcessDied);
    expect(participant.callIds()).toEqual(['a.create.v1']);
    const logged = (await store.steps('s1')).find(
      (entry) =>
        entry.stepIndex === 1 && entry.direction === StepDirection.Forward,
    );
    expect(logged?.status).toBe(StepStatus.Dispatched);

    kit.clock.advance(LEASE_EXPIRED_MS);
    const job = new SagaRecoveryJob({
      sagas: kit.managerFor('node-b'),
      store: kit.store,
      settings: kit.settings,
      clock: kit.clock,
    });
    await job.run();

    const saga = await kit.store.get('s1');
    expect(saga?.status).toBe(SagaStatus.Completed);
    expect(participant.keysOf('b.create.v1')).toEqual([logged?.idempotencyKey]);
    expect(participant.effects.get('b.create.v1')).toBe(1);
    expect(participant.liveResources).toBe(3);
  });

  it('resumes a saga that died before saving the step result and leaves it Completed', async () => {
    const participant = new FakeParticipant();
    const store = new CrashingSagaStore();
    const kit = crashingKit(participant, store);
    store.crashBeforeOutcome(1);

    await expect(
      kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's1' }),
    ).rejects.toBeInstanceOf(ProcessDied);

    kit.clock.advance(LEASE_EXPIRED_MS);
    await new SagaRecoveryJob({
      sagas: kit.managerFor('node-b'),
      store: kit.store,
      settings: kit.settings,
      clock: kit.clock,
    }).run();

    expect((await kit.store.get('s1'))?.status).toBe(SagaStatus.Completed);
    expect(participant.keysOf('b.create.v1')).toHaveLength(2);
    expect(new Set(participant.keysOf('b.create.v1')).size).toBe(1);
    expect(participant.effects.get('b.create.v1')).toBe(1);
  });

  it('a three-step saga that fails on the third still compensates after the crash', async () => {
    const participant = new FakeParticipant();
    participant.script('c.create.v1', RpcOutcome.businessError('SOLD_OUT'));
    const store = new CrashingSagaStore();
    const kit = crashingKit(participant, store);
    store.crashBeforeOutcome(1);

    await expect(
      kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's1' }),
    ).rejects.toBeInstanceOf(ProcessDied);

    kit.clock.advance(LEASE_EXPIRED_MS);
    await new SagaRecoveryJob({
      sagas: kit.managerFor('node-b'),
      store: kit.store,
      settings: kit.settings,
      clock: kit.clock,
    }).run();

    const saga = await kit.store.get('s1');
    expect(saga?.status).toBe(SagaStatus.Compensated);
    expect(saga?.lastErrorCode).toBe('SOLD_OUT');
    expect(participant.removes()).toEqual(['b.remove.v1', 'a.remove.v1']);
    expect(participant.liveResources).toBe(0);
    expect(participant.effects.get('b.create.v1')).toBe(1);
  });
});
