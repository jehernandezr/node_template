import { RpcOutcome, Deadline } from '@platform/primitives';
import { SagaErrorCode, SagaError } from '../saga-error.ts';
import { FakeParticipant } from '../../__tests__/utils/sample-sagas/fake-participant.ts';
import { SagaEngineKit } from '../../__tests__/utils/saga-engine-kit.ts';
import type { SampleState } from '../../__tests__/utils/sample-sagas/sample-state.ts';
import {
  BigIntInputSaga,
  CyclicInputSaga,
  DateStateSaga,
  ForwardOnlySaga,
  ProgressSaga,
  ThreeStepSaga,
  ThrowingInputSaga,
  ThrowingSaga,
  VolatileSaga,
  CompensationInputSaga,
  LookupSaga,
  OutputCompensationSaga,
} from '../../__tests__/utils/sample-sagas/index.ts';
import {
  SagaEventKind,
  SagaStatus,
  StepStatus,
  StepDirection,
} from '../../domain/saga.enum.ts';
import { type SagaSettingsInput, SagaSettings } from '../saga-settings.ts';
import { Saga } from '../saga.ts';
import type { SagaInstance } from '../saga-instance.ts';
import {
  SEND,
  SEND_AGAIN,
  STEP_A,
} from '../../__tests__/utils/sample-sagas/sample-rpcs.ts';
import { FixedClock, FixedRandomSource } from '@platform/kernel/test-utils';
import { FailureKind, PlatformError } from '@platform/kernel';
import {
  CrashingSagaStore,
  ProcessDied,
} from '../../__tests__/utils/stores/crashing-saga-store.ts';
import { InMemorySagaStore } from '../../__tests__/utils/stores/in-memory-saga-store.ts';
import { type InvokeOptions, RpcInvoker } from '../rpc-invoker.ts';

/** Network error that the classifier treats as transient. */
class NetworkError extends PlatformError {
  override readonly code = 'NET.RESET';

  constructor() {
    super('connection reset', { failureKind: FailureKind.Transient });
  }
}

/** Participant whose `b.create.v1` calls take a second of the saga's clock before they answer. */
class SlowParticipant extends FakeParticipant {
  static readonly CALL_MS = 1_000;

  clock = new FixedClock();

  override async invoke(
    callId: string,
    input: unknown,
    idempotencyKey: string,
    options?: InvokeOptions,
  ): Promise<RpcOutcome<unknown>> {
    if (callId === 'b.create.v1') {
      this.clock.advance(SlowParticipant.CALL_MS);
    }
    return super.invoke(callId, input, idempotencyKey, options);
  }
}

function setup(
  settings: Partial<SagaSettingsInput> = {},
  definitions: Saga[] = [new ThreeStepSaga(), new ForwardOnlySaga()],
) {
  const participant = new FakeParticipant();
  const kit = new SagaEngineKit({
    invoker: participant,
    definitions,
    settings,
  });
  const events: SagaEventKind[] = [];
  kit.sagas.onEvent((event) => {
    events.push(event.kind);
  });
  return { kit, participant, events, store: kit.store };
}

describe('SagaManager steps forward', () => {
  describe('transient failures and deadlines', () => {
    it('suspends on a transient failure, leaves the step uncertain and completes on retry', async () => {
      const { kit, participant, store } = setup();
      participant.script('b.create.v1', RpcOutcome.transientFailure('timeout'));

      const suspended = await kit.sagas.start(ThreeStepSaga, {
        state: {},
        sagaId: 's1',
      });
      expect(suspended.status).toBe(SagaStatus.Suspended);
      expect(
        (await store.steps('s1')).find((e) => e.stepIndex === 1)?.status,
      ).toBe(StepStatus.Uncertain);

      kit.clock.advance(1_000);
      const resumed = await kit.managerFor('node-b').resume('s1');

      expect(resumed.status).toBe(SagaStatus.Completed);
      expect(resumed.lastErrorDetail).toBeNull();
      expect(
        participant.calls
          .filter((c) => c.callId === 'b.create.v1')
          .map((c) => c.idempotencyKey),
      ).toEqual(['s1:1:forward', 's1:1:forward']);
    });

    it('uses the backoff formula with equal jitter when retrying', async () => {
      const { kit, participant, store } = setup();
      participant.script('b.create.v1', RpcOutcome.transientFailure('timeout'));

      await kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's1' });

      const instance = await store.get('s1');
      expect(kit.settings.suspendPolicy().backoff(1)).toBe(750);
      expect(instance?.nextAttemptAt?.getTime()).toBe(
        kit.clock.now().getTime() + 750,
      );
    });

    it('treats a transient error thrown by the invoker as a suspension', async () => {
      const { kit, participant } = setup();
      participant.script('b.create.v1', new NetworkError());

      const result = await kit.sagas.start(ThreeStepSaga, {
        state: {},
        sagaId: 's1',
      });

      expect(result.status).toBe(SagaStatus.Suspended);
      expect(result.lastErrorCode).toBe(SagaErrorCode.TransientFailure);
    });

    it('compensates an uncertain step, including itself, when the deadline has passed', async () => {
      const { kit, participant } = setup();
      participant.script('b.create.v1', RpcOutcome.transientFailure('timeout'));

      await kit.sagas.start(ThreeStepSaga, {
        state: {},
        sagaId: 's1',
        deadlineMs: 500,
      });
      kit.clock.advance(1_000);
      const result = await kit.managerFor('node-b').resume('s1');

      expect(result.status).toBe(SagaStatus.Compensated);
      expect(result.lastErrorCode).toBe(SagaErrorCode.DeadlineExceeded);
      expect(participant.removes()).toEqual(['b.remove.v1', 'a.remove.v1']);
    });

    it('undoes an uncertain step, including itself, once the deadline passes while it is suspended', async () => {
      const { kit, participant } = setup();
      participant.script('b.create.v1', RpcOutcome.uncertain('timeout'));

      const suspended = await kit.sagas.start(ThreeStepSaga, {
        state: {},
        sagaId: 's1',
        deadlineMs: 500,
      });
      kit.clock.advance(1_000);
      const result = await kit.managerFor('node-b').resume('s1');

      expect(suspended.lastErrorCode).toBe(SagaErrorCode.UncertainOutcome);
      expect(result.status).toBe(SagaStatus.Compensated);
      expect(result.lastErrorCode).toBe(SagaErrorCode.DeadlineExceeded);
      expect(participant.keysOf('b.create.v1')).toHaveLength(1);
      expect(participant.removes()).toEqual(['b.remove.v1', 'a.remove.v1']);
    });

    it('undoes an uncertain step at once, including itself, when its call outlives the deadline', async () => {
      const participant = new SlowParticipant();
      const kit = new SagaEngineKit({
        invoker: participant,
        definitions: [new ThreeStepSaga()],
      });
      participant.clock = kit.clock;
      participant.script('b.create.v1', RpcOutcome.uncertain('timeout'));

      const result = await kit.sagas.start(ThreeStepSaga, {
        state: {},
        sagaId: 's1',
        deadlineMs: 500,
      });

      expect(result.status).toBe(SagaStatus.Compensated);
      expect(result.lastErrorCode).toBe(SagaErrorCode.DeadlineExceeded);
      expect(participant.keysOf('b.create.v1')).toHaveLength(1);
      expect(participant.removes()).toEqual(['b.remove.v1', 'a.remove.v1']);
    });

    it('dispatches no step that can be undone if the deadline had passed at start', async () => {
      const { kit, participant } = setup();

      const result = await kit.sagas.start(ThreeStepSaga, {
        state: {},
        sagaId: 's1',
        deadlineMs: 0,
      });

      expect(result.status).toBe(SagaStatus.Compensated);
      expect(result.lastErrorCode).toBe(SagaErrorCode.DeadlineExceeded);
      expect(participant.calls).toEqual([]);
    });

    it('undoes the saga, including the step, when the number of suspension attempts is exceeded', async () => {
      const { kit, participant } = setup({ maxSuspendAttempts: 2 });
      participant.script(
        'b.create.v1',
        ...[1, 2, 3].map(() => RpcOutcome.transientFailure('timeout')),
      );
      await kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's1' });

      kit.clock.advance(2_000);
      await kit.managerFor('node-b').resume('s1');
      kit.clock.advance(10_000);
      const exhausted = await kit.managerFor('node-b').resume('s1');

      expect(exhausted.status).toBe(SagaStatus.Compensated);
      expect(exhausted.lastErrorCode).toBe(SagaErrorCode.RetriesExhausted);
      expect(participant.removes()).toEqual(['b.remove.v1', 'a.remove.v1']);
    });

    it('undoes the saga when the suspension exceeds the maximum age', async () => {
      const { kit, participant } = setup({ maxSuspendAgeMs: 500 });
      participant.script(
        'b.create.v1',
        RpcOutcome.transientFailure('timeout'),
        RpcOutcome.transientFailure('timeout'),
      );
      await kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's1' });

      kit.clock.advance(1_000);
      const result = await kit.managerFor('node-b').resume('s1');

      expect(result.status).toBe(SagaStatus.Compensated);
      expect(result.lastErrorCode).toBe(SagaErrorCode.RetriesExhausted);
    });

    it('never schedules the next attempt of a step that can be undone after the saga deadline', async () => {
      const { kit, participant } = setup();
      participant.script('b.create.v1', RpcOutcome.transientFailure('timeout'));

      const suspended = await kit.sagas.start(ThreeStepSaga, {
        state: {},
        sagaId: 's1',
        deadlineMs: 1,
      });

      expect(suspended.status).toBe(SagaStatus.Suspended);
      expect(suspended.nextAttemptAt).toEqual(suspended.deadlineAt);
    });

    it('starts every saga with a deadline from its lifetime, shortened by the start options', async () => {
      const { kit } = setup();

      const lifetime = await kit.sagas.start(ThreeStepSaga, {
        state: {},
        sagaId: 's1',
      });
      const shorter = await kit.sagas.start(ThreeStepSaga, {
        state: {},
        sagaId: 's2',
        deadlineMs: 1_000,
      });
      const longer = await kit.sagas.start(ThreeStepSaga, {
        state: {},
        sagaId: 's3',
        deadlineMs: 10 * Saga.DEFAULT_MAX_LIFETIME_MS,
      });

      const start = lifetime.createdAt.getTime();
      expect(lifetime.deadlineAt?.getTime()).toBe(
        start + Saga.DEFAULT_MAX_LIFETIME_MS,
      );
      expect(shorter.deadlineAt?.getTime()).toBe(start + 1_000);
      expect(longer.deadlineAt?.getTime()).toBe(
        start + Saga.DEFAULT_MAX_LIFETIME_MS,
      );
    });
  });

  describe('steps that advance in rounds', () => {
    it('repeats a pending round without spending suspensions and completes when it finishes', async () => {
      const { kit, participant } = setup({ maxSuspendAttempts: 2 }, [
        new ProgressSaga(),
      ]);
      participant.script(
        'b.create.v1',
        ...Array.from({ length: 5 }, () =>
          RpcOutcome.transientFailure(ProgressSaga.ROUND_PENDING),
        ),
      );
      let result = await kit.sagas.start(ProgressSaga, {
        state: {},
        sagaId: 's1',
      });

      for (let round = 0; round < 5; round += 1) {
        expect(result.status).toBe(SagaStatus.Suspended);
        expect(result.attempts).toBe(0);
        kit.clock.advance(2_000);
        result = await kit.managerFor('node-b').resume('s1');
      }

      expect(result.status).toBe(SagaStatus.Completed);
    });

    it('compensates a round that does not finish within the saga deadline', async () => {
      const { kit, participant } = setup({}, [new ProgressSaga()]);
      participant.script(
        'b.create.v1',
        ...Array.from({ length: 5 }, () =>
          RpcOutcome.transientFailure(ProgressSaga.ROUND_PENDING),
        ),
      );
      await kit.sagas.start(ProgressSaga, {
        state: {},
        sagaId: 's1',
        deadlineMs: 3_000,
      });

      kit.clock.advance(2_000);
      await kit.managerFor('node-b').resume('s1');
      kit.clock.advance(2_000);
      const result = await kit.managerFor('node-b').resume('s1');

      expect(result.status).toBe(SagaStatus.Compensated);
      expect(result.lastErrorCode).toBe(SagaErrorCode.DeadlineExceeded);
      expect(participant.removes()).toEqual(['b.remove.v1', 'a.remove.v1']);
    });

    it('still counts a transient failure for another reason in that step as a suspension', async () => {
      const { kit, participant } = setup({}, [new ProgressSaga()]);
      participant.script('b.create.v1', RpcOutcome.transientFailure('timeout'));

      const result = await kit.sagas.start(ProgressSaga, {
        state: {},
        sagaId: 's1',
      });

      expect(result.status).toBe(SagaStatus.Suspended);
      expect(result.attempts).toBe(1);
    });
  });

  describe('forward-only steps and protocol violations', () => {
    it('never compensates a transient failure of a forward-only step, even if the deadline has passed', async () => {
      const { kit, participant } = setup();
      participant.script(
        'post.send.v1',
        RpcOutcome.transientFailure('timeout'),
        RpcOutcome.transientFailure('timeout'),
      );
      await kit.sagas.start(ForwardOnlySaga, {
        state: {},
        sagaId: 's1',
        deadlineMs: 100,
      });

      kit.clock.advance(1_000);
      const result = await kit.managerFor('node-b').resume('s1');

      expect(result.status).toBe(SagaStatus.Suspended);
      expect(result.direction).toBe(StepDirection.Forward);
      expect(participant.removes()).toEqual([]);
    });

    it('requires intervention on a business error of a forward-only step and does not compensate', async () => {
      const { kit, participant } = setup();
      participant.script('post.send.v1', RpcOutcome.businessError('NOPE'));

      const result = await kit.sagas.start(ForwardOnlySaga, {
        state: {},
        sagaId: 's1',
      });

      expect(result.status).toBe(SagaStatus.RequiresIntervention);
      expect(result.lastErrorCode).toBe('NOPE');
      expect(participant.removes()).toEqual([]);
    });

    it('compensates a protocol violation, including the step, and emits the alert', async () => {
      const { kit, participant, events } = setup();
      participant.script(
        'b.create.v1',
        RpcOutcome.protocolViolation('bad shape'),
      );

      const result = await kit.sagas.start(ThreeStepSaga, {
        state: {},
        sagaId: 's1',
      });

      expect(result.status).toBe(SagaStatus.Compensated);
      expect(result.lastErrorCode).toBe(SagaErrorCode.ProtocolViolation);
      expect(result.lastErrorDetail).toBe('bad shape');
      expect(participant.removes()).toEqual(['b.remove.v1', 'a.remove.v1']);
      expect(events).toContain(SagaEventKind.ProtocolViolation);
    });

    it('requires intervention when a forward-only step runs out of retries', async () => {
      const { kit, participant } = setup({ maxSuspendAgeMs: 500 });
      participant.script(
        'post.send.v1',
        RpcOutcome.transientFailure('timeout'),
        RpcOutcome.transientFailure('timeout'),
      );
      await kit.sagas.start(ForwardOnlySaga, { state: {}, sagaId: 's1' });

      kit.clock.advance(1_000);
      const result = await kit.managerFor('node-b').resume('s1');

      expect(result.status).toBe(SagaStatus.RequiresIntervention);
      expect(participant.removes()).toEqual([]);
    });

    it('requires intervention on a protocol violation of a forward-only step', async () => {
      const { kit, participant, events } = setup();
      participant.script('post.send.v1', RpcOutcome.protocolViolation('bad'));

      const result = await kit.sagas.start(ForwardOnlySaga, {
        state: {},
        sagaId: 's1',
      });

      expect(result.status).toBe(SagaStatus.RequiresIntervention);
      expect(result.lastErrorCode).toBe(SagaErrorCode.ProtocolViolation);
      expect(events).toContain(SagaEventKind.ProtocolViolation);
    });

    it('treats an output that is not JSON as a protocol violation', async () => {
      const { kit, participant } = setup();
      participant.script(
        'a.create.v1',
        RpcOutcome.success({ id: 'x', at: 'now', big: BigInt(1) }),
      );

      const result = await kit.sagas.start(ThreeStepSaga, {
        state: {},
        sagaId: 's1',
      });

      expect(result.status).toBe(SagaStatus.Compensated);
      expect(result.lastErrorCode).toBe(SagaErrorCode.ProtocolViolation);
      expect(typeof result.lastErrorDetail).toBe('string');
      expect(participant.removes()).toEqual(['a.remove.v1']);
    });
  });

  describe('state, events and inputs', () => {
    it('requires intervention if onSuccess throws, and leaves the step as succeeded', async () => {
      const { kit, store } = setup({}, [new ThrowingSaga()]);

      const result = await kit.sagas.start(ThrowingSaga, {
        state: {},
        sagaId: 's1',
      });

      expect(result.status).toBe(SagaStatus.RequiresIntervention);
      expect(result.lastErrorCode).toBe(SagaErrorCode.StateUpdateFailed);
      expect(result.lastErrorDetail).toBe('Error: state rule failed');
      expect(
        (await store.steps('s1')).find((e) => e.stepIndex === 0)?.status,
      ).toBe(StepStatus.Succeeded);
    });

    it('stops showing the error from previous attempts when the step succeeds', async () => {
      const { kit, participant } = setup();
      participant.script('b.create.v1', RpcOutcome.transientFailure('timeout'));
      await kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's1' });

      kit.clock.advance(1_000);
      const result = await kit.managerFor('node-b').resume('s1');

      expect(result.lastErrorCode).toBeNull();
      expect(result.lastErrorDetail).toBeNull();
    });

    it('requires intervention if onSuccess leaves a value that is not JSON', async () => {
      const { kit, events } = setup({}, [new DateStateSaga()]);

      const result = await kit.sagas.start(DateStateSaga, {
        state: {},
        sagaId: 's1',
      });

      expect(result.status).toBe(SagaStatus.RequiresIntervention);
      expect(result.lastErrorCode).toBe(SagaErrorCode.StateUpdateFailed);
      expect(events).toEqual([SagaEventKind.RequiresIntervention]);
    });

    it('requires intervention if a step input is not JSON, without calling the participant', async () => {
      const { kit, participant } = setup({}, [new BigIntInputSaga()]);

      const result = await kit.sagas.start(BigIntInputSaga, {
        state: {},
        sagaId: 's1',
      });

      expect(result.status).toBe(SagaStatus.RequiresIntervention);
      expect(result.lastErrorCode).toBe(SagaErrorCode.InputBuildFailed);
      expect(participant.calls).toEqual([]);
    });

    it('requires intervention if building the input throws, with the error name and message', async () => {
      const { kit } = setup({}, [new ThrowingInputSaga()]);

      const result = await kit.sagas.start(ThrowingInputSaga, {
        state: {},
        sagaId: 's1',
      });

      expect(result.lastErrorCode).toBe(SagaErrorCode.InputBuildFailed);
      expect(result.lastErrorDetail).toBe('Error: cannot build');
    });

    it('requires intervention if the input has a cycle', async () => {
      const { kit } = setup({}, [new CyclicInputSaga()]);

      const result = await kit.sagas.start(CyclicInputSaga, {
        state: {},
        sagaId: 's1',
      });

      expect(result.lastErrorCode).toBe(SagaErrorCode.InputBuildFailed);
    });

    it('retries with the stored input and does not rebuild the input', async () => {
      const saga = new VolatileSaga();
      const { kit, participant } = setup({}, [saga]);
      participant.script('b.create.v1', RpcOutcome.transientFailure('timeout'));
      await kit.sagas.start(VolatileSaga, { state: {}, sagaId: 's1' });

      kit.clock.advance(1_000);
      await kit.managerFor('node-b').resume('s1');

      const bCalls = participant.calls.filter(
        (c) => c.callId === 'b.create.v1',
      );
      expect(bCalls).toHaveLength(2);
      expect(bCalls[1]?.input).toEqual(bCalls[0]?.input);
      expect(saga.counts.inputs).toBe(1);
    });
  });

  describe('configuration building', () => {
    it('takes the backoff wait from the injected random generator', () => {
      const settings = new SagaSettings(
        { owner: 'node-a' },
        new FixedRandomSource([0.5]),
      );

      expect(settings.suspendPolicy().backoff(2)).toBe(1500);
    });
  });
});

function compensationSetup(definitions: Saga[] = [new ThreeStepSaga()]) {
  const participant = new FakeParticipant();
  const kit = new SagaEngineKit({ invoker: participant, definitions });
  const events: SagaEventKind[] = [];
  kit.sagas.onEvent((event) => {
    events.push(event.kind);
  });
  return { kit, participant, events };
}

describe('SagaManager steps compensation', () => {
  it('skips read-only steps when undoing', async () => {
    const { kit, participant } = compensationSetup([new LookupSaga()]);
    participant.script('c.create.v1', RpcOutcome.businessError('SOLD_OUT'));

    const result = await kit.sagas.start(LookupSaga, {
      state: {},
      sagaId: 's1',
    });

    expect(result.status).toBe(SagaStatus.Compensated);
    expect(participant.callIds()).toEqual([
      'a.create.v1',
      'a.lookup.v1',
      'c.create.v1',
      'a.remove.v1',
    ]);
  });

  it('records each forward step with its compensation and the input built after it succeeded', async () => {
    const { kit } = compensationSetup();

    const result = await kit.sagas.start(ThreeStepSaga, {
      state: {},
      sagaId: 's1',
    });
    const state = result.state as SampleState;
    const forward = (await kit.store.steps('s1')).filter(
      (entry) => entry.direction === StepDirection.Forward,
    );

    expect(
      forward.map((entry) => ({
        callId: entry.compensationCallId,
        input: entry.compensationInput,
        ready: entry.compensationReady,
        forwardOnly: entry.forwardOnly,
      })),
    ).toEqual([
      {
        callId: 'a.remove.v1',
        input: { id: state.a },
        ready: true,
        forwardOnly: false,
      },
      {
        callId: 'b.remove.v1',
        input: { id: state.b },
        ready: true,
        forwardOnly: false,
      },
      {
        callId: 'c.remove.v1',
        input: { id: state.c },
        ready: true,
        forwardOnly: false,
      },
    ]);
  });

  it('requires intervention when an uncertain step must be undone and its compensation was never built', async () => {
    const { kit, participant } = compensationSetup([
      new OutputCompensationSaga(),
    ]);
    participant.script('a.create.v1', RpcOutcome.transientFailure('timeout'));

    await kit.sagas.start(OutputCompensationSaga, {
      state: {},
      sagaId: 's1',
      deadlineMs: 500,
    });
    kit.clock.advance(1_000);
    const result = await kit.managerFor('node-b').resume('s1');

    expect(result.status).toBe(SagaStatus.RequiresIntervention);
    expect(result.lastErrorCode).toBe(SagaErrorCode.InputBuildFailed);
    expect(participant.removes()).toEqual([]);
  });

  it('requires intervention if the compensation input cannot be built', async () => {
    const { kit, participant } = compensationSetup([
      new CompensationInputSaga(),
    ]);
    participant.script('c.create.v1', RpcOutcome.businessError('SOLD_OUT'));

    const result = await kit.sagas.start(CompensationInputSaga, {
      state: {},
      sagaId: 's1',
    });

    expect(result.status).toBe(SagaStatus.RequiresIntervention);
    expect(result.lastErrorCode).toBe(SagaErrorCode.InputBuildFailed);
    expect(result.lastErrorDetail).toBe('Error: no reference');
    expect(participant.removes()).toEqual([]);
  });

  it('moves to CompensationFailed on a protocol violation and emits the alert', async () => {
    const { kit, participant, events } = compensationSetup();
    participant.script('c.create.v1', RpcOutcome.businessError('SOLD_OUT'));
    participant.script('b.remove.v1', RpcOutcome.protocolViolation('broken'));

    const result = await kit.sagas.start(ThreeStepSaga, {
      state: {},
      sagaId: 's1',
    });

    expect(result.status).toBe(SagaStatus.CompensationFailed);
    expect(result.lastErrorCode).toBe(SagaErrorCode.ProtocolViolation);
    expect(result.lastErrorDetail).toBe('broken');
    expect(events).toContain(SagaEventKind.ProtocolViolation);
    expect(participant.removes()).toEqual(['b.remove.v1']);
  });

  it('retries the compensation with the input the log recorded, built only at dispatch and after success', async () => {
    const saga = new VolatileSaga();
    const { kit, participant } = compensationSetup([saga]);
    participant.script('c.create.v1', RpcOutcome.businessError('SOLD_OUT'));
    participant.script('b.remove.v1', RpcOutcome.transientFailure('timeout'));
    await kit.sagas.start(VolatileSaga, { state: {}, sagaId: 's1' });

    kit.clock.advance(1_000);
    const result = await kit.managerFor('node-b').resume('s1');

    expect(result.status).toBe(SagaStatus.Compensated);
    const removes = participant.calls.filter((c) => c.callId === 'b.remove.v1');
    expect(removes).toHaveLength(2);
    expect(removes[1]?.input).toEqual(removes[0]?.input);
    expect(saga.counts.compensations).toBe(2);
  });
});

/** Two forward-only sends after a step that can be undone. */
class DoubleSendSaga extends Saga<SampleState> {
  readonly type = 'double-send';

  protected override define(): void {
    this.step(STEP_A, {
      input: () => ({ name: 'a' }),
      onSuccess: (s, out) => {
        s.a = out.id;
      },
      compensationInput: (s) => ({ id: s.a }),
    });
    this.step(SEND, { input: () => ({ name: 'first' }), forwardOnly: true });
    this.step(SEND_AGAIN, {
      input: () => ({ name: 'second' }),
      forwardOnly: true,
    });
  }
}

/** Recovers `s1` from the sagas service once its retry is overdue, with no grace period. */
function recoverLater(kit: SagaEngineKit): Promise<SagaInstance> {
  kit.clock.advance(60_000);
  return kit.sagasService().recover('s1', 0);
}

describe('SagaManager.recover, from the log alone', () => {
  it('leaves a saga alone while it is not abandoned', async () => {
    const { kit, participant } = compensationSetup();
    participant.script('b.create.v1', RpcOutcome.transientFailure('timeout'));
    await kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's1' });

    const result = await kit.sagasService().recover('s1', 0);

    expect(result.status).toBe(SagaStatus.Suspended);
    expect(participant.removes()).toEqual([]);
  });

  it('undoes a suspended saga from its uncertain step down, with no definition registered', async () => {
    const { kit, participant } = compensationSetup();
    participant.script('b.create.v1', RpcOutcome.transientFailure('timeout'));
    const started = await kit.sagas.start(ThreeStepSaga, {
      state: {},
      sagaId: 's1',
    });
    const a = (started.state as SampleState).a;

    const result = await recoverLater(kit);

    expect(result.status).toBe(SagaStatus.Compensated);
    expect(result.lastErrorCode).toBe(SagaErrorCode.Abandoned);
    expect(
      participant.calls
        .filter((c) => c.callId.includes('.remove.'))
        .map((c) => [c.callId, c.input]),
    ).toEqual([
      ['b.remove.v1', {}],
      ['a.remove.v1', { id: a }],
    ]);
  });

  it('keeps compensating a saga that was already compensating', async () => {
    const { kit, participant } = compensationSetup();
    participant.script('c.create.v1', RpcOutcome.businessError('SOLD_OUT'));
    participant.script('b.remove.v1', RpcOutcome.transientFailure('timeout'));
    await kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's1' });

    const result = await recoverLater(kit);

    expect(result.status).toBe(SagaStatus.Compensated);
    expect(participant.removes()).toEqual([
      'b.remove.v1',
      'b.remove.v1',
      'a.remove.v1',
    ]);
  });

  it('sends a recorded forward-only last step again with its key and completes', async () => {
    const { kit, participant } = compensationSetup([new ForwardOnlySaga()]);
    participant.script('post.send.v1', RpcOutcome.transientFailure('timeout'));
    await kit.sagas.start(ForwardOnlySaga, { state: {}, sagaId: 's1' });

    const result = await recoverLater(kit);

    expect(result.status).toBe(SagaStatus.Completed);
    expect(participant.removes()).toEqual([]);
    const keys = participant.keysOf('post.send.v1');
    expect(keys).toHaveLength(2);
    expect(keys[1]).toBe(keys[0]);
  });

  it('asks for intervention when a forward-only step finishes but the next one was never recorded', async () => {
    const { kit, participant } = compensationSetup([new DoubleSendSaga()]);
    participant.script('post.send.v1', RpcOutcome.transientFailure('timeout'));
    await kit.sagas.start(DoubleSendSaga, { state: {}, sagaId: 's1' });

    const result = await recoverLater(kit);

    expect(result.status).toBe(SagaStatus.RequiresIntervention);
    expect(result.lastErrorCode).toBe(SagaErrorCode.StepNotRecorded);
    expect(participant.callIds()).not.toContain(SEND_AGAIN.id);
  });
});

/** Beyond the default 30 s lease: the crashed process no longer renews it. */
const LEASE_EXPIRED_MS = 30_001;

/** Store that loses the lease on the given renewal call. */
class FlakyRenewalStore extends InMemorySagaStore {
  private calls = 0;

  constructor(private readonly failOnCall: number) {
    super();
  }

  override async renewLease(
    id: string,
    token: string,
    until: Date,
  ): Promise<boolean> {
    this.calls += 1;
    if (this.calls === this.failOnCall) {
      return false;
    }
    return super.renewLease(id, token, until);
  }
}

/** Store that records the date until which each lease is renewed. */
class RenewalRecordingStore extends InMemorySagaStore {
  readonly renewals: Date[] = [];

  override async renewLease(
    id: string,
    token: string,
    until: Date,
  ): Promise<boolean> {
    this.renewals.push(until);
    return super.renewLease(id, token, until);
  }
}

/** Invoker that records the deadline and context of each RPC. */
class RecordingInvoker extends FakeParticipant {
  readonly deadlines: (Deadline | undefined)[] = [];

  override async invoke(
    callId: string,
    input: unknown,
    key: string,
    options?: InvokeOptions,
  ) {
    this.deadlines.push(options?.deadline);
    return super.invoke(callId, input, key, options);
  }
}

/** Invoker that does not respond until its signal is aborted and stores that signal. */
class HangingInvoker extends RpcInvoker {
  readonly signals: AbortSignal[] = [];

  override invoke(
    _callId: string,
    _input: unknown,
    _key: string,
    options?: InvokeOptions,
  ): Promise<RpcOutcome<unknown>> {
    if (options?.signal !== undefined) {
      this.signals.push(options.signal);
    }
    return new Promise<RpcOutcome<unknown>>(() => undefined);
  }
}

/** Invoker that returns something that is not an RPC result. */
class BrokenInvoker extends RpcInvoker {
  override invoke(): Promise<RpcOutcome<unknown>> {
    return Promise.resolve({} as RpcOutcome<unknown>);
  }
}

describe('SagaManager steps calls', () => {
  it('loses the lease without writing when the renewal fails before the RPC', async () => {
    const store = new FlakyRenewalStore(2);
    const participant = new FakeParticipant();
    const kit = new SagaEngineKit({
      invoker: participant,
      definitions: [new ThreeStepSaga()],
      store,
    });

    const error: unknown = await kit.sagas
      .start(ThreeStepSaga, { state: {}, sagaId: 's1' })
      .catch((caught: unknown) => caught);

    expect((error as SagaError).code).toBe(SagaErrorCode.LeaseLost);
    expect(participant.callIds()).toEqual(['a.create.v1']);
    const instance = await store.get('s1');
    expect(instance?.currentStep).toBe(1);
    expect(instance?.status).toBe(SagaStatus.Running);
    expect(
      (await store.steps('s1')).find((e) => e.stepIndex === 1)?.status,
    ).toBe(StepStatus.Dispatched);
  });

  it('reinvokes a Dispatched entry as is, without dispatching it again', async () => {
    const store = new CrashingSagaStore();
    const participant = new FakeParticipant();
    const kit = new SagaEngineKit({
      invoker: participant,
      definitions: [new ThreeStepSaga()],
      store,
    });
    store.crashAfterDispatch(1);
    await expect(
      kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's1' }),
    ).rejects.toBeInstanceOf(ProcessDied);
    const dispatched = (await store.steps('s1')).find(
      (entry) => entry.stepIndex === 1,
    );

    kit.clock.advance(LEASE_EXPIRED_MS);
    await kit.managerFor('node-b').resume('s1');

    const settled = (await store.steps('s1')).find(
      (entry) => entry.stepIndex === 1,
    );
    expect(settled?.status).toBe(StepStatus.Succeeded);
    expect(settled?.startedAt).toEqual(dispatched?.startedAt);
    expect(settled?.input).toEqual(dispatched?.input);
    expect(participant.keysOf('b.create.v1')).toEqual([
      dispatched?.idempotencyKey,
    ]);
  });

  it('aborts the RPC when its deadline expires, leaves it uncertain and retries later', async () => {
    const invoker = new HangingInvoker();
    const kit = new SagaEngineKit({
      invoker,
      definitions: [new ThreeStepSaga()],
      settings: { maxStepDurationMs: 100, leaseMs: 1_000 },
    });

    const suspended = await kit.sagas.start(ThreeStepSaga, {
      state: {},
      sagaId: 's1',
    });

    expect(suspended.status).toBe(SagaStatus.Suspended);
    expect(suspended.lastErrorDetail).toBe('timed out after 100 ms');
    expect(invoker.signals).toHaveLength(1);
    expect(invoker.signals[0]?.aborted).toBe(true);
    const logged = (await kit.store.steps('s1')).find((e) => e.stepIndex === 0);
    expect(logged?.status).toBe(StepStatus.Uncertain);
  });

  it('renews the lease beyond the step deadline and passes the deadline to the RPC', async () => {
    const store = new RenewalRecordingStore();
    const invoker = new RecordingInvoker();
    const kit = new SagaEngineKit({
      invoker,
      definitions: [new ThreeStepSaga()],
      store,
    });
    const start = kit.clock.now().getTime();

    await kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's1' });

    expect(store.renewals[0]?.getTime()).toBe(start + 30_000);
    expect(invoker.deadlines[0]?.atMs).toBe(start + 25_000);
  });

  it('classifies a result of unknown shape as a protocol violation', async () => {
    const kit = new SagaEngineKit({
      invoker: new BrokenInvoker(),
      definitions: [new ThreeStepSaga()],
    });

    const result = await kit.sagas.start(ThreeStepSaga, {
      state: {},
      sagaId: 's1',
    });

    expect(result.status).toBe(SagaStatus.CompensationFailed);
    expect(result.lastErrorCode).toBe(SagaErrorCode.ProtocolViolation);
    expect(result.lastErrorDetail).toBe('invalid-invoker-result');
  });

  it('sends the stored context on each step and keeps it after a recovery', async () => {
    const participant = new FakeParticipant();
    const kit = new SagaEngineKit({
      invoker: participant,
      definitions: [new ThreeStepSaga()],
    });
    participant.script('b.create.v1', RpcOutcome.transientFailure('timeout'));
    const context = { tenantId: 't1', actorId: 'u1' };

    await kit.sagas.start(ThreeStepSaga, {
      state: {},
      sagaId: 's1',
      tenantId: context.tenantId,
      requestedBy: context.actorId,
    });
    kit.clock.advance(1_000);
    await kit.managerFor('node-b').resume('s1');

    expect(participant.calls.map((c) => c.context)).toEqual([
      context,
      context,
      context,
      context,
    ]);
  });

  it('sends an empty context when none is given', async () => {
    const participant = new FakeParticipant();
    const kit = new SagaEngineKit({
      invoker: participant,
      definitions: [new ThreeStepSaga()],
    });

    await kit.sagas.start(ThreeStepSaga, { state: {}, sagaId: 's1' });

    expect(
      participant.calls.every((c) => Object.keys(c.context ?? {}).length === 0),
    ).toBe(true);
  });
});
