import { Saga } from '../saga.ts';
import { SagaErrorCode, SagaError } from '../saga-error.ts';
import { FakeParticipant } from '../../__tests__/utils/fake-participant.ts';
import { SagaEngineKit } from '../../__tests__/utils/saga-engine-kit.ts';
import {
  ThreeStepSaga,
  ForwardOnlySaga,
  type SampleState,
} from '../../__tests__/utils/sample-sagas.ts';
import {
  SagaStatus,
  SagaEventKind,
  StepDirection,
  StepStatus,
} from '../../domain/saga.enum.ts';
import { CallOutcome } from '@platform/primitives';
import { InMemorySagaDirectory } from '../../__tests__/utils/in-memory-saga-directory.ts';
import { SagaStepRunner } from '../saga-step-runner.ts';
import { CallOutcomeFactory, FailureClassifier } from '@platform/primitives';
import {
  CrashingSagaStore,
  ProcessDied,
} from '../../__tests__/utils/crashing-saga-store.ts';
import { InMemorySagaStore } from '../../__tests__/utils/in-memory-saga-store.ts';
import { SagaInstance } from '../saga-instance.ts';
import { type DispatchWrite } from '../saga-store.ts';
import {
  SequentialIdGenerator,
  FixedClock,
  FixedRandomSource,
} from '@platform/kernel/test-utils';
import {
  Redactor,
  RequestContextStore,
  Tracing,
  TraceContextRestorer,
  AlarmMetric,
} from '@platform/observability';
import { InMemoryTransactionManager } from '../../__tests__/utils/in-memory-transaction-manager.ts';
import { ContextRecordingSagaStore } from '../../__tests__/utils/context-recording-saga-store.ts';
import { RecordingLogger } from '../../__tests__/utils/recording-logger.ts';
import { SagaInstanceBuilder } from '../../__tests__/utils/saga-instance-builder.ts';
import { SagaSettings } from '../saga-settings.ts';
import { RecordingAlarmMetrics } from '@platform/observability/test-utils';

describe('SagaManager.typeOf', () => {
  class NotRegisteredSaga extends Saga<object> {
    readonly type = 'not-registered';

    protected override define(): void {}
  }

  describe('by class', () => {
    it('starts the saga of the registered class', async () => {
      const kit = new SagaEngineKit({
        invoker: new FakeParticipant(),
        definitions: [new ThreeStepSaga()],
      });

      const result = await kit.sagas.start(ThreeStepSaga, { state: {} });

      expect(result.status).toBe(SagaStatus.Completed);
    });

    it('rejects an unregistered class with UnknownDefinition', async () => {
      const kit = new SagaEngineKit({
        invoker: new FakeParticipant(),
        definitions: [new ThreeStepSaga()],
      });

      await expect(
        kit.sagas.start(NotRegisteredSaga, { state: {} }),
      ).rejects.toMatchObject({ code: SagaErrorCode.UnknownDefinition });
    });
  });
});

describe('SagaManager tracking', () => {
  const TENANT = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a01';
  const ANA = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9b01';
  const BEA = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9b02';
  const SAGA_ID = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9f01';

  function setup() {
    const participant = new FakeParticipant();
    const directory = new InMemorySagaDirectory();
    const kit = new SagaEngineKit({
      invoker: participant,
      definitions: [new ThreeStepSaga()],
      directory,
    });
    return { kit, participant, directory, tracked: kit.sagas };
  }

  const startOf = () => ({
    sagaId: SAGA_ID,
    tenantId: TENANT,
    requestedBy: ANA,
    state: {},
  });

  describe('requested sagas', () => {
    it('records the saga with its type, tenant and requester and runs it on their behalf', async () => {
      const { kit, directory, tracked } = setup();

      await tracked.start(ThreeStepSaga, startOf());

      expect(directory.entries.get(SAGA_ID)).toEqual({
        sagaId: SAGA_ID,
        type: new ThreeStepSaga().type,
        tenantId: TENANT,
        requestedBy: ANA,
      });
      const instance = await kit.store.get(SAGA_ID);
      expect(instance?.status).toBe(SagaStatus.Completed);
      expect(instance?.context).toMatchObject({
        tenantId: TENANT,
        actorId: ANA,
      });
    });

    it('shows the status only to whoever requested the saga', async () => {
      const { tracked } = setup();
      await tracked.start(ThreeStepSaga, startOf());

      const mine = await tracked.view(SAGA_ID, ANA);
      const theirs = await tracked.view(SAGA_ID, BEA);

      expect(mine).toMatchObject({
        sagaId: SAGA_ID,
        type: new ThreeStepSaga().type,
        status: SagaStatus.Completed,
        finishedAt: expect.any(Date),
      });
      expect(theirs).toBeNull();
      expect(
        await tracked.view('0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9f99', ANA),
      ).toBeNull();
    });

    it('counts a suspended saga as unsettled and a finished one as settled', async () => {
      const { participant, tracked } = setup();
      participant.script(
        'b.create.v1',
        CallOutcome.transientFailure('timeout'),
      );

      await tracked.start(ThreeStepSaga, startOf());

      expect(await tracked.isUnsettled(SAGA_ID)).toBe(true);
      expect(await tracked.view(SAGA_ID, ANA)).toMatchObject({
        status: SagaStatus.Suspended,
        finishedAt: null,
      });
    });

    it('does not count a saga that was never recorded as unsettled', async () => {
      const { tracked } = setup();

      expect(await tracked.isUnsettled(SAGA_ID)).toBe(false);
    });

    it('records the saga once when it is started again with the same id', async () => {
      const { kit, directory, tracked } = setup();

      await tracked.start(ThreeStepSaga, startOf());
      await tracked.start(ThreeStepSaga, { ...startOf(), requestedBy: BEA });

      expect(directory.entries.get(SAGA_ID)?.requestedBy).toBe(ANA);
      expect((await kit.store.get(SAGA_ID))?.status).toBe(SagaStatus.Completed);
    });
  });
});

describe('SagaManager runs', () => {
  class CrashOnCompensation extends CrashingSagaStore {
    private armed = true;

    override async dispatchStep(write: DispatchWrite): Promise<SagaInstance> {
      if (this.armed && write.step.direction === StepDirection.Compensate) {
        this.armed = false;
        this.crashAfterDispatch(write.step.stepIndex);
      }
      return super.dispatchStep(write);
    }
  }

  class StaleRunInvoker extends FakeParticipant {
    private armed = true;

    constructor(
      private readonly takeOver: () => Promise<void>,
      private readonly callId: string,
    ) {
      super();
    }

    override async invoke(
      callId: string,
      input: unknown,
      key: string,
      options?: Parameters<FakeParticipant['invoke']>[3],
    ): Promise<CallOutcome<unknown>> {
      if (this.armed && callId === this.callId) {
        this.armed = false;
        await this.takeOver();
      }
      return super.invoke(callId, input, key, options);
    }
  }

  function setup(store?: InMemorySagaStore) {
    const participant = new FakeParticipant();
    const kit = new SagaEngineKit({
      invoker: participant,
      definitions: [new ThreeStepSaga(), new ForwardOnlySaga()],
      ...(store === undefined ? {} : { store }),
    });
    const events: SagaEventKind[] = [];
    kit.sagas.onEvent((event) => {
      events.push(event.kind);
    });
    return { kit, participant, events, store: kit.store };
  }

  describe('SagaManager run', () => {
    describe('happy path and compensation', () => {
      it('runs each step in order, completes and normalizes the outputs', async () => {
        const { kit, participant, events, store } = setup();

        const result = await kit.sagas.start(ThreeStepSaga, {
          state: {},
          sagaId: 's1',
        });

        expect(result.status).toBe(SagaStatus.Completed);
        expect(result.state).toEqual({
          a: 'a-1',
          b: 'b-2',
          c: 'c-3',
          bAt: '1970-01-01T00:00:00.000Z',
        });
        expect(participant.callIds()).toEqual([
          'a.create.v1',
          'b.create.v1',
          'c.create.v1',
        ]);
        expect(participant.liveResources).toBe(3);
        const logged = (await store.steps('s1')).find(
          (entry) => entry.stepIndex === 1,
        );
        expect((logged?.output as { at: string }).at).toBe(
          '1970-01-01T00:00:00.000Z',
        );
        expect(events).toEqual([SagaEventKind.Completed]);
      });

      it('compensates the completed steps in reverse order after a business error', async () => {
        const { kit, participant, events } = setup();
        participant.script(
          'c.create.v1',
          CallOutcome.businessError('SOLD_OUT'),
        );

        const result = await kit.sagas.start(ThreeStepSaga, {
          state: {},
          sagaId: 's1',
        });

        expect(result.status).toBe(SagaStatus.Compensated);
        expect(result.lastErrorCode).toBe('SOLD_OUT');
        expect(participant.removes()).toEqual(['b.remove.v1', 'a.remove.v1']);
        expect(participant.liveResources).toBe(0);
        expect(events).toEqual([SagaEventKind.Compensated]);
      });

      it('moves to CompensationFailed when a compensation returns a business error', async () => {
        const { kit, participant } = setup();
        participant.script(
          'c.create.v1',
          CallOutcome.businessError('SOLD_OUT'),
        );
        participant.script('b.remove.v1', CallOutcome.businessError('LOCKED'));

        const result = await kit.sagas.start(ThreeStepSaga, {
          state: {},
          sagaId: 's1',
        });

        expect(result.status).toBe(SagaStatus.CompensationFailed);
        expect(result.lastErrorCode).toBe('LOCKED');
        expect(participant.removes()).toEqual(['b.remove.v1']);
        expect(participant.liveResources).toBe(2);
      });

      it('suspends on a transient compensation failure and finishes on retry', async () => {
        const { kit, participant } = setup();
        participant.script(
          'c.create.v1',
          CallOutcome.businessError('SOLD_OUT'),
        );
        participant.script(
          'b.remove.v1',
          CallOutcome.transientFailure('timeout'),
        );

        const suspended = await kit.sagas.start(ThreeStepSaga, {
          state: {},
          sagaId: 's1',
        });
        expect(suspended.status).toBe(SagaStatus.Suspended);
        expect(suspended.direction).toBe(StepDirection.Compensate);

        kit.clock.advance(1_000);
        const resumed = await kit.managerFor('node-b').resume('s1');

        expect(resumed.status).toBe(SagaStatus.Compensated);
        expect(participant.removes()).toEqual([
          'b.remove.v1',
          'b.remove.v1',
          'a.remove.v1',
        ]);
        expect(participant.liveResources).toBe(0);
      });
    });

    describe('crash and recovery', () => {
      it('resends a dispatched step with the same key after a crash and produces a single effect', async () => {
        const store = new CrashingSagaStore();
        const { kit, participant } = setup(store);
        store.crashAfterDispatch(1);

        await expect(
          kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's1' }),
        ).rejects.toBeInstanceOf(ProcessDied);
        expect(participant.callIds()).toEqual(['a.create.v1']);

        kit.clock.advance(30_001);
        const resumed = await kit.managerFor('node-b').resume('s1');

        expect(resumed.status).toBe(SagaStatus.Completed);
        expect(participant.keysOf('b.create.v1')).toEqual(['s1:1:forward']);
        expect(participant.effects.get('b.create.v1')).toBe(1);
      });

      it('repeats a call whose effect happened before the crash and returns the stored result', async () => {
        const store = new CrashingSagaStore();
        const { kit, participant } = setup(store);
        store.crashBeforeOutcome(1);

        await expect(
          kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's1' }),
        ).rejects.toBeInstanceOf(ProcessDied);
        expect(participant.effects.get('b.create.v1')).toBe(1);

        kit.clock.advance(30_001);
        const resumed = await kit.managerFor('node-b').resume('s1');

        expect(participant.keysOf('b.create.v1')).toEqual([
          's1:1:forward',
          's1:1:forward',
        ]);
        expect(participant.effects.get('b.create.v1')).toBe(1);
        expect((resumed.state as SampleState).bAt).toBe(
          '1970-01-01T00:00:00.000Z',
        );
      });

      it('does not resume a saga whose lease is held by another run until the lease expires', async () => {
        const store = new CrashingSagaStore();
        const { kit } = setup(store);
        store.crashAfterDispatch();
        await expect(
          kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's1' }),
        ).rejects.toBeInstanceOf(ProcessDied);

        const blocked = await kit
          .managerFor('node-b')
          .resume('s1')
          .catch((error: unknown) => error);
        expect((blocked as SagaError).code).toBe(
          SagaErrorCode.LeaseNotAcquired,
        );

        kit.clock.advance(30_001);
        await expect(
          kit.managerFor('node-b').resume('s1'),
        ).resolves.toMatchObject({ status: SagaStatus.Completed });
      });

      it('lets only one of two concurrent resumptions run the step', async () => {
        const store = new CrashingSagaStore();
        const { kit, participant } = setup(store);
        store.crashAfterDispatch(1);
        await expect(
          kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's1' }),
        ).rejects.toBeInstanceOf(ProcessDied);
        kit.clock.advance(30_001);

        const worker = kit.managerFor('node-b');
        const outcomes = await Promise.allSettled([
          worker.resume('s1'),
          worker.resume('s1'),
        ]);

        expect(outcomes.filter((o) => o.status === 'fulfilled')).toHaveLength(
          1,
        );
        const rejected = outcomes.find(
          (o): o is PromiseRejectedResult => o.status === 'rejected',
        );
        expect((rejected?.reason as SagaError).code).toBe(
          SagaErrorCode.LeaseNotAcquired,
        );
        expect(
          participant.calls.filter((c) => c.callId === 'b.create.v1'),
        ).toHaveLength(1);
        expect(participant.effects.get('b.create.v1')).toBe(1);
      });

      it('rejects the write of a stale run that lost the lease and leaves the record to the new one', async () => {
        const store = new InMemorySagaStore();
        const holder: { kit?: SagaEngineKit } = {};
        const stale = new StaleRunInvoker(async () => {
          holder.kit?.clock.advance(30_001);
          await holder.kit?.managerFor('node-b').resume('s1');
        }, 'b.create.v1');
        const kit = new SagaEngineKit({
          invoker: stale,
          definitions: [new ThreeStepSaga()],
          store,
        });
        holder.kit = kit;

        const error: unknown = await kit.sagas
          .start(ThreeStepSaga, { state: {}, sagaId: 's1' })
          .catch((caught: unknown) => caught);

        expect((error as SagaError).code).toBe(SagaErrorCode.LeaseLost);
        expect(stale.effects.get('b.create.v1')).toBe(1);
        const logged = (await store.steps('s1')).find(
          (entry) => entry.stepIndex === 1,
        );
        expect(logged?.status).toBe(StepStatus.Succeeded);
        expect((await store.get('s1'))?.status).toBe(SagaStatus.Completed);
      });
    });

    describe('acceptance: a crash halfway through compensation does not change the result', () => {
      async function runFailingSaga(crash: boolean) {
        const store = crash
          ? new CrashOnCompensation()
          : new CrashingSagaStore();
        const { kit, participant } = setup(store);
        participant.script(
          'c.create.v1',
          CallOutcome.businessError('SOLD_OUT'),
        );
        if (crash) {
          await expect(
            kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's1' }),
          ).rejects.toBeInstanceOf(ProcessDied);
          kit.clock.advance(30_001);
          await kit.managerFor('node-b').resume('s1');
        } else {
          await kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's1' });
        }
        const instance = await store.get('s1');
        const steps = (await store.steps('s1')).map((entry) => ({
          stepIndex: entry.stepIndex,
          direction: entry.direction,
          callId: entry.callId,
          status: entry.status,
          idempotencyKey: entry.idempotencyKey,
          input: entry.input,
          output: entry.output,
          errorCode: entry.errorCode,
        }));
        return {
          participant,
          status: instance?.status,
          currentStep: instance?.currentStep,
          lastErrorCode: instance?.lastErrorCode,
          steps,
        };
      }

      it('compensates the first two with the stored input and output, with the same keys', async () => {
        const control = await runFailingSaga(false);
        const crashed = await runFailingSaga(true);

        expect(crashed.status).toBe(SagaStatus.Compensated);
        expect(crashed.steps).toEqual(control.steps);
        expect(crashed.currentStep).toBe(control.currentStep);
        expect(crashed.lastErrorCode).toBe(control.lastErrorCode);
        expect(crashed.participant.removes()).toEqual([
          'b.remove.v1',
          'a.remove.v1',
        ]);
        expect(new Set(crashed.participant.keysOf('b.remove.v1')).size).toBe(1);
        expect(crashed.participant.liveResources).toBe(0);
      });
    });
  });
});

describe('SagaManager.start', () => {
  function setup(options: { transactions?: InMemoryTransactionManager } = {}) {
    const participant = new FakeParticipant();
    const kit = new SagaEngineKit({
      invoker: participant,
      definitions: [new ThreeStepSaga(), new ForwardOnlySaga()],
      ...(options.transactions === undefined
        ? {}
        : { transactions: options.transactions }),
    });
    return { kit, participant };
  }

  async function codeOf(action: Promise<unknown>): Promise<unknown> {
    try {
      await action;
    } catch (error) {
      return error instanceof SagaError ? error.code : error;
    }
    return undefined;
  }

  describe('SagaManager.start', () => {
    describe('idempotent start', () => {
      it('returns the existing instance without running the saga again', async () => {
        const { kit, participant } = setup();

        const first = await kit.sagas.start(ThreeStepSaga, {
          state: {},
          idempotencyKey: 'order-1',
        });
        const second = await kit.sagas.start(ThreeStepSaga, {
          state: {},
          idempotencyKey: 'order-1',
        });

        expect(second.id).toBe(first.id);
        expect(second.status).toBe(SagaStatus.Completed);
        expect(participant.callIds()).toHaveLength(3);
      });

      it('treats the input as the same even when the keys come in another order', async () => {
        const { kit, participant } = setup();

        const first = await kit.sagas.start(ThreeStepSaga, {
          state: { a: 'x', b: 'y' },
          idempotencyKey: 'order-1',
        });
        const second = await kit.sagas.start(ThreeStepSaga, {
          state: { b: 'y', a: 'x' },
          idempotencyKey: 'order-1',
        });

        expect(second.id).toBe(first.id);
        expect(participant.callIds()).toHaveLength(3);
      });

      it('rejects the same key with another input with IdempotencyKeyConflict', async () => {
        const { kit, participant } = setup();
        await kit.sagas.start(ThreeStepSaga, {
          state: { a: 'x' },
          idempotencyKey: 'k1',
        });

        expect(
          await codeOf(
            kit.sagas.start(ThreeStepSaga, {
              state: { a: 'other' },
              idempotencyKey: 'k1',
            }),
          ),
        ).toBe(SagaErrorCode.IdempotencyKeyConflict);
        expect(participant.callIds()).toHaveLength(3);
      });

      it('rejects the same key from another saga type', async () => {
        const { kit } = setup();
        await kit.sagas.start(ThreeStepSaga, {
          state: {},
          idempotencyKey: 'k1',
        });

        expect(
          await codeOf(
            kit.sagas.start(ForwardOnlySaga, {
              state: {},
              idempotencyKey: 'k1',
            }),
          ),
        ).toBe(SagaErrorCode.IdempotencyKeyConflict);
      });

      it('stores the fingerprint of the initial input with the instance', async () => {
        const { kit } = setup();

        await kit.sagas.start(ThreeStepSaga, {
          state: { a: 'x' },
          sagaId: 's1',
          idempotencyKey: 'k1',
        });

        expect((await kit.store.get('s1'))?.inputDigest).toBe(
          SagaInstance.digest({ a: 'x' }),
        );
      });
    });

    describe('input validation', () => {
      it('rejects a state that does not survive JSON with InvalidState', async () => {
        const { kit } = setup();

        expect(
          await codeOf(
            kit.sagas.start(ThreeStepSaga, {
              state: { seen: new Map() } as never,
            }),
          ),
        ).toBe(SagaErrorCode.InvalidState);
        expect(
          await codeOf(
            kit.sagas.start(ThreeStepSaga, {
              state: { when: new Date() } as never,
            }),
          ),
        ).toBe(SagaErrorCode.InvalidState);
      });
    });

    describe('use case transactions', () => {
      it('creates the instance inside the transaction and runs it after commit', async () => {
        const transactions = new InMemoryTransactionManager();
        const { kit, participant } = setup({ transactions });
        let id = '';

        await transactions.runInTransaction(async () => {
          const started = await kit.sagas.start(ThreeStepSaga, {
            state: {},
            idempotencyKey: 'k',
          });
          id = started.id;
          expect(started.status).toBe(SagaStatus.Running);
          expect(participant.calls).toHaveLength(0);
        });

        expect((await kit.store.get(id))?.status).toBe(SagaStatus.Completed);
        expect(participant.callIds()).toHaveLength(3);
      });

      it('runs no step if the transaction rolls back after starting', async () => {
        const transactions = new InMemoryTransactionManager();
        const { kit, participant } = setup({ transactions });

        await expect(
          transactions.runInTransaction(async () => {
            await kit.sagas.start(ThreeStepSaga, {
              state: {},
              idempotencyKey: 'k',
            });
            throw new Error('boom');
          }),
        ).rejects.toThrow('boom');

        expect(participant.calls).toHaveLength(0);
      });

      it('outside a transaction it runs the saga immediately', async () => {
        const transactions = new InMemoryTransactionManager();
        const { kit, participant } = setup({ transactions });

        const result = await kit.sagas.start(ThreeStepSaga, { state: {} });

        expect(result.status).toBe(SagaStatus.Completed);
        expect(participant.callIds()).toHaveLength(3);
      });
    });

    describe('events and listeners', () => {
      it('emits nothing when resuming an already finished saga', async () => {
        const { kit } = setup();
        await kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's1' });
        const events: SagaEventKind[] = [];
        kit.sagas.onEvent((event) => {
          events.push(event.kind);
        });

        const result = await kit.managerFor('node-b').resume('s1');

        expect(result.status).toBe(SagaStatus.Completed);
        expect(events).toEqual([]);
      });

      it('emits nothing when a retry leaves the saga suspended', async () => {
        const { kit, participant } = setup();
        participant.script(
          'b.create.v1',
          CallOutcome.transientFailure('timeout'),
          CallOutcome.transientFailure('timeout'),
        );
        const events: SagaEventKind[] = [];
        kit.sagas.onEvent((event) => {
          events.push(event.kind);
        });
        await kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's1' });
        expect(events).toEqual([SagaEventKind.Suspended]);
        events.length = 0;

        kit.clock.advance(1_000);
        const result = await kit.managerFor('node-b').resume('s1');

        expect(result.status).toBe(SagaStatus.Suspended);
        expect(events).toEqual([]);
      });

      it('ignores listeners that throw or reject', async () => {
        const { kit } = setup();
        kit.sagas.onEvent(() => {
          throw new Error('sync listener');
        });
        kit.sagas.onEvent(() => Promise.reject(new Error('async listener')));

        await expect(
          kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's1' }),
        ).resolves.toMatchObject({ status: SagaStatus.Completed });
      });
    });

    describe('when releasing the lease fails after the run', () => {
      it('returns the completed instance, which the lease expiry frees', async () => {
        const store = new (class extends InMemorySagaStore {
          override releaseLease(): Promise<void> {
            return Promise.reject(new Error('release failed'));
          }
        })();
        const kit = new SagaEngineKit({
          invoker: new FakeParticipant(),
          definitions: [new ThreeStepSaga()],
          store,
        });

        await expect(
          kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's1' }),
        ).resolves.toMatchObject({ status: SagaStatus.Completed });
      });
    });

    describe('identifiers and tokens', () => {
      it('generates the saga id and the lease token with the IdGenerator', async () => {
        const store = new (class extends InMemorySagaStore {
          readonly tokens: string[] = [];

          override async releaseLease(
            id: string,
            token: string,
          ): Promise<void> {
            this.tokens.push(token);
            return super.releaseLease(id, token);
          }
        })();
        const kit = new SagaEngineKit({
          invoker: new FakeParticipant(),
          definitions: [new ThreeStepSaga()],
          store,
        });
        const expected = new SequentialIdGenerator();

        const result = await kit.sagas.start(ThreeStepSaga, { state: {} });

        expect(result.id).toBe(expected.next().toString());
        expect(store.tokens[0]).toBe(`node-a:${expected.next().toString()}`);
      });
    });
  });

  describe('SagaManager.start tenant', () => {
    const TENANT_A = '0193f1c2-0000-7000-8000-0000000000a1';
    const TENANT_B = '0193f1c2-0000-7000-8000-0000000000b2';

    it('creates the instance with the tenant of its context in the request context, not the request tenant', async () => {
      const requestContext = new RequestContextStore(
        new Tracing(new Redactor()),
      );
      const store = new ContextRecordingSagaStore(requestContext);
      const kit = new SagaEngineKit({
        invoker: new FakeParticipant(),
        definitions: [new ThreeStepSaga()],
        store,
        requestContext,
      });

      await requestContext.run({ tenantId: TENANT_A }, () =>
        kit.sagas.start(ThreeStepSaga, {
          state: {},
          tenantId: TENANT_B,
        }),
      );

      expect(store.createdIn).toEqual([TENANT_B]);
    });

    it('creates the instance in the request tenant when its context names none', async () => {
      const requestContext = new RequestContextStore(
        new Tracing(new Redactor()),
      );
      const store = new ContextRecordingSagaStore(requestContext);
      const kit = new SagaEngineKit({
        invoker: new FakeParticipant(),
        definitions: [new ThreeStepSaga()],
        store,
        requestContext,
      });

      await requestContext.run({ tenantId: TENANT_A }, () =>
        kit.sagas.start(ThreeStepSaga, { state: {} }),
      );

      expect(store.createdIn).toEqual([TENANT_A]);
    });
  });
});

describe('SagaManager leases', () => {
  class BrokenReleaseStore extends InMemorySagaStore {
    override async releaseLease(): Promise<void> {
      throw new Error('database unavailable');
    }
  }

  function keeperFor(store: InMemorySagaStore, logger?: RecordingLogger) {
    const clock = new FixedClock(new Date('2026-01-01T00:00:00.000Z'));
    const tracing = new Tracing(new Redactor());
    return {
      clock,
      keeper: new SagaStepRunner({
        store,
        invoker: new FakeParticipant(),
        settings: new SagaSettings(
          { owner: 'node-a' },
          new FixedRandomSource([0.5]),
        ),
        clock,
        ids: new SequentialIdGenerator(),
        tracing,
        restorer: new TraceContextRestorer(tracing),
        outcomes: new CallOutcomeFactory(new FailureClassifier()),
        publish: () => undefined,
        ...(logger === undefined ? {} : { logger }),
      }),
    };
  }

  async function codeOf(action: Promise<unknown>): Promise<unknown> {
    try {
      await action;
    } catch (error) {
      return error instanceof SagaError ? error.code : error;
    }
    return undefined;
  }

  describe('SagaStepRunner leases', () => {
    it('creates a run with the owner and a token from the IdGenerator', () => {
      const { keeper } = keeperFor(new InMemorySagaStore());

      const run = keeper.newRun('s1');

      expect(run.sagaId).toBe('s1');
      expect(run.token).toMatch(/^node-a:[0-9a-f-]{36}$/);
    });

    it('rejects taking the lease of a saga that does not exist with NotFound', async () => {
      const { keeper } = keeperFor(new InMemorySagaStore());

      expect(await codeOf(keeper.acquire(keeper.newRun('missing')))).toBe(
        SagaErrorCode.NotFound,
      );
    });

    it('rejects taking a lease held by another run with LeaseNotAcquired', async () => {
      const store = new InMemorySagaStore();
      const { keeper, clock } = keeperFor(store);
      await store.create(SagaInstanceBuilder.aSaga().build());
      await store.tryAcquireLease(
        SagaInstanceBuilder.DEFAULT_ID,
        'other:1',
        new Date(clock.now().getTime() + 60_000),
        clock.now(),
      );

      expect(
        await codeOf(
          keeper.acquire(keeper.newRun(SagaInstanceBuilder.DEFAULT_ID)),
        ),
      ).toBe(SagaErrorCode.LeaseNotAcquired);
    });

    it('does not throw when releasing the failed lease and logs it', async () => {
      const logger = new RecordingLogger();
      const { keeper } = keeperFor(new BrokenReleaseStore(), logger);

      await expect(
        keeper.releaseQuietly(keeper.newRun('s1')),
      ).resolves.toBeUndefined();
      expect(logger.at('warn')).toHaveLength(1);
    });
  });
});

describe('SagaManager events', () => {
  function kitWith(
    options: {
      logger?: RecordingLogger;
      alarms?: RecordingAlarmMetrics;
    } = {},
  ) {
    const participant = new FakeParticipant();
    const kit = new SagaEngineKit({
      invoker: participant,
      definitions: [new ThreeStepSaga()],
      ...options,
    });
    return { kit, participant };
  }

  it('delivers the event to each subscribed listener', async () => {
    const { kit } = kitWith();
    const received: string[] = [];
    kit.sagas.onEvent((event) => {
      received.push(`${event.kind}:${event.sagaId}:${event.lastErrorCode}`);
    });

    await kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's1' });

    expect(received).toEqual(['completed:s1:null']);
  });

  it('the function returned by onEvent removes the listener', async () => {
    const { kit } = kitWith();
    let count = 0;
    const unsubscribe = kit.sagas.onEvent(() => {
      count += 1;
    });

    await kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's1' });
    unsubscribe();
    await kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's2' });

    expect(count).toBe(1);
  });

  it('ignores listeners that throw or reject and logs them', async () => {
    const logger = new RecordingLogger();
    const { kit } = kitWith({ logger });
    kit.sagas.onEvent(() => {
      throw new Error('sync');
    });
    kit.sagas.onEvent(() => Promise.reject(new Error('async')));

    await kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's1' });
    await new Promise((resolve) => setImmediate(resolve));

    expect(logger.at('warn')).toHaveLength(2);
  });

  it('counts the alarm for a saga that stops for a person and not for one that completes', async () => {
    const alarms = new RecordingAlarmMetrics();
    const { kit, participant } = kitWith({ alarms });

    await kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's1' });
    participant.script('c.create.v1', CallOutcome.businessError('SOLD_OUT'));
    participant.script('b.remove.v1', CallOutcome.businessError('LOCKED'));
    await kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's2' });

    expect(alarms.counts).toEqual([AlarmMetric.SagasAwaitingIntervention]);
  });
});
