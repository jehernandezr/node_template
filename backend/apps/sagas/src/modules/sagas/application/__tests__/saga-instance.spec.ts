import { SagaErrorCode, SagaError } from '../saga-error.ts';
import { SagaInstanceBuilder } from '../../__tests__/utils/saga-instance-builder.ts';
import { SagaInstance, type SuspendPolicy } from '../saga-instance.ts';
import {
  SagaStatus,
  StepDirection,
  StepStatus,
} from '../../domain/saga.enum.ts';
import { PlatformError } from '@platform/kernel';
import { SagaIntervention } from '@contracts/sagas';

const NOW = SagaInstanceBuilder.NOW;
const at = (offsetMs: number): Date => new Date(NOW.getTime() + offsetMs);
const SAGA_ID = SagaInstanceBuilder.DEFAULT_ID;

const POLICY: SuspendPolicy = {
  maxSuspendAttempts: 2,
  maxSuspendAgeMs: 10_000,
  backoff: () => 500,
};

function startInput(
  context: { tenantId?: string; actorId?: string; traceparent?: string } | null,
) {
  return {
    id: SAGA_ID,
    type: 'tenant.onboarding',
    idempotencyKey: 'key-1',
    state: { name: 'acme' },
    inputDigest: 'digest-1',
    context,
    leaseToken: 'worker-a:1',
    leaseUntil: at(30_000),
    deadlineAt: null,
    stepCount: 3,
    now: NOW,
  };
}

/** Error thrown by `reusableFor`, or `null` if it does not throw, to inspect its fields. */
function thrownBy(action: () => unknown): SagaError | null {
  try {
    action();
    return null;
  } catch (error) {
    return error instanceof SagaError ? error : null;
  }
}

describe('SagaInstance', () => {
  describe('start', () => {
    it('starts in Running, at step 0 going forward, with version 0 and the run lease', () => {
      const instance = SagaInstance.start(startInput(null));

      expect(instance.toProps()).toEqual({
        id: SAGA_ID,
        type: 'tenant.onboarding',
        idempotencyKey: 'key-1',
        status: SagaStatus.Running,
        state: { name: 'acme' },
        currentStep: 0,
        stepCount: 3,
        direction: StepDirection.Forward,
        version: 0,
        leaseToken: 'worker-a:1',
        leaseUntil: at(30_000),
        nextAttemptAt: null,
        attempts: 0,
        suspendedSince: null,
        deadlineAt: null,
        lastErrorCode: null,
        lastErrorDetail: null,
        context: null,
        inputDigest: 'digest-1',
        createdAt: NOW,
        updatedAt: NOW,
      });
    });

    it('normalizes the context and keeps only the present fields', () => {
      const instance = SagaInstance.start(
        startInput({ tenantId: 'tenant-1', actorId: undefined }),
      );

      expect(instance.context).toEqual({ tenantId: 'tenant-1' });
      expect(Object.keys(instance.context ?? {})).toEqual(['tenantId']);
    });

    it('stores null when the context ends up empty', () => {
      const instance = SagaInstance.start(
        startInput({ tenantId: undefined, actorId: undefined }),
      );

      expect(instance.context).toBeNull();
      expect(instance.tenantId).toBeNull();
    });

    it('exposes the tenant of the context', () => {
      const instance = SagaInstance.start(
        startInput({ tenantId: 'tenant-7', traceparent: '00-a-b-01' }),
      );

      expect(instance.tenantId).toBe('tenant-7');
      expect(instance.context?.traceparent).toBe('00-a-b-01');
    });
  });

  describe('finish', () => {
    it('stops the saga in RequiresIntervention with the code and the detail', () => {
      const instance = SagaInstanceBuilder.aSaga()
        .with({
          status: SagaStatus.Suspended,
          nextAttemptAt: at(1),
          suspendedSince: at(0),
        })
        .build()
        .finish(SagaStatus.RequiresIntervention, 'X.Y', 'detail', at(50));

      expect(instance.status).toBe(SagaStatus.RequiresIntervention);
      expect(instance.nextAttemptAt).toBeNull();
      expect(instance.suspendedSince).toBeNull();
      expect(instance.lastErrorCode).toBe('X.Y');
      expect(instance.lastErrorDetail).toBe('detail');
      expect(instance.updatedAt).toEqual(at(50));
      expect(instance.isFinished()).toBe(true);
    });

    it('can also leave the compensation in CompensationFailed', () => {
      const instance = SagaInstanceBuilder.aSaga()
        .with({
          direction: StepDirection.Compensate,
          status: SagaStatus.Compensating,
        })
        .build()
        .finish(SagaStatus.CompensationFailed, 'LOCKED', null, at(5));

      expect(instance.status).toBe(SagaStatus.CompensationFailed);
      expect(instance.direction).toBe(StepDirection.Compensate);
      expect(instance.lastErrorDetail).toBeNull();
      expect(instance.isFinished()).toBe(true);
    });
  });

  describe('states and deadline', () => {
    it.each([
      SagaStatus.Completed,
      SagaStatus.Compensated,
      SagaStatus.CompensationFailed,
      SagaStatus.RequiresIntervention,
    ])('%s es terminal', (status) => {
      expect(
        SagaInstanceBuilder.aSaga().with({ status }).build().isFinished(),
      ).toBe(true);
    });

    it.each([
      SagaStatus.Running,
      SagaStatus.Suspended,
      SagaStatus.Compensating,
    ])('%s is open', (status) => {
      expect(
        SagaInstanceBuilder.aSaga().with({ status }).build().isFinished(),
      ).toBe(false);
    });

    it('the deadline is met at its exact instant and never if it does not exist', () => {
      const withDeadline = SagaInstanceBuilder.aSaga()
        .with({ deadlineAt: at(1_000) })
        .build();

      expect(withDeadline.deadlinePassed(at(999))).toBe(false);
      expect(withDeadline.deadlinePassed(at(1_000))).toBe(true);
      expect(SagaInstanceBuilder.aSaga().build().deadlinePassed(at(1e9))).toBe(
        false,
      );
    });
  });

  describe('reusableFor', () => {
    it('returns the same instance with the same type and digest', () => {
      const instance = SagaInstanceBuilder.aSaga()
        .with({ inputDigest: 'd1' })
        .build();

      expect(instance.reusableFor('tenant.onboarding', 'd1')).toBe(instance);
    });

    it('rejects another type with IdempotencyKeyConflict', () => {
      const instance = SagaInstanceBuilder.aSaga().build();

      expect(
        thrownBy(() => instance.reusableFor('other', 'digest-1'))?.code,
      ).toBe(SagaErrorCode.IdempotencyKeyConflict);
    });

    it('rejects another digest with IdempotencyKeyConflict and the saga id in details', () => {
      const instance = SagaInstanceBuilder.aSaga()
        .with({ inputDigest: 'd1' })
        .build();

      const error = thrownBy(() =>
        instance.reusableFor('tenant.onboarding', 'd2'),
      );

      expect(error?.code).toBe(SagaErrorCode.IdempotencyKeyConflict);
      expect(error?.details).toEqual({ sagaId: SAGA_ID });
    });
  });

  describe('transitions', () => {
    it('recordDispatch moves to Running going forward and to Compensating when undoing', () => {
      const instance = SagaInstanceBuilder.aSaga()
        .with({ nextAttemptAt: at(3) })
        .build();

      const forward = instance.recordDispatch(StepDirection.Forward, at(10));
      expect(forward.status).toBe(SagaStatus.Running);
      expect(forward.nextAttemptAt).toBeNull();
      expect(forward.updatedAt).toEqual(at(10));

      const back = instance.recordDispatch(StepDirection.Compensate, at(11));
      expect(back.status).toBe(SagaStatus.Compensating);
    });

    it('completeStep advances, applies the state and clears the error from previous attempts', () => {
      const instance = SagaInstanceBuilder.aSaga()
        .with({
          attempts: 3,
          suspendedSince: at(1),
          nextAttemptAt: at(2),
          lastErrorCode: 'X',
          lastErrorDetail: 'y',
        })
        .build();

      const next = instance.completeStep(0, { a: 'a-1' }, at(20));

      expect(next.status).toBe(SagaStatus.Running);
      expect(next.currentStep).toBe(1);
      expect(next.state).toEqual({ a: 'a-1' });
      expect(next.attempts).toBe(0);
      expect(next.suspendedSince).toBeNull();
      expect(next.nextAttemptAt).toBeNull();
      expect(next.lastErrorCode).toBeNull();
      expect(next.lastErrorDetail).toBeNull();
      expect(next.updatedAt).toEqual(at(20));
    });

    it('completeStep of the last step the start recorded ends in Completed and leaves the index on that step', () => {
      const instance = SagaInstanceBuilder.aSaga()
        .with({ currentStep: 2 })
        .build();

      const done = instance.completeStep(2, {}, at(1));

      expect(done.status).toBe(SagaStatus.Completed);
      expect(done.currentStep).toBe(2);
    });

    it('startCompensation points to the highest compensable step and keeps the error', () => {
      const steps = [
        SagaInstanceBuilder.aStep(SAGA_ID, 0, { status: StepStatus.Succeeded }),
        SagaInstanceBuilder.aStep(SAGA_ID, 1, { status: StepStatus.Succeeded }),
      ];
      const instance = SagaInstanceBuilder.aSaga()
        .with({ currentStep: 2 })
        .build();

      const compensating = instance
        .withSteps(steps)
        .startCompensation(1, 'SOLD_OUT', 'detail', at(4));

      expect(compensating.direction).toBe(StepDirection.Compensate);
      expect(compensating.status).toBe(SagaStatus.Compensating);
      expect(compensating.currentStep).toBe(1);
      expect(compensating.lastErrorCode).toBe('SOLD_OUT');
      expect(compensating.lastErrorDetail).toBe('detail');
    });

    it('startCompensation ends in Compensated when nothing needs undoing', () => {
      const instance = SagaInstanceBuilder.aSaga()
        .with({ currentStep: 0 })
        .build();

      const done = instance.startCompensation(0, 'SOLD_OUT', null, at(4));

      expect(done.status).toBe(SagaStatus.Compensated);
      expect(done.currentStep).toBe(0);
    });

    it('startCompensation skips steps the log records without a compensation', () => {
      const steps = [
        SagaInstanceBuilder.aStep(SAGA_ID, 0, { status: StepStatus.Succeeded }),
        SagaInstanceBuilder.aStep(SAGA_ID, 1, {
          status: StepStatus.Succeeded,
          compensationCallId: null,
        }),
      ];
      const instance = SagaInstanceBuilder.aSaga()
        .with({ currentStep: 2 })
        .build();

      const compensating = instance
        .withSteps(steps)
        .startCompensation(1, 'X', null, at(1));

      expect(compensating.currentStep).toBe(0);
    });

    it('completeCompensation keeps the direction and the error that started the compensation', () => {
      const steps = [
        SagaInstanceBuilder.aStep(SAGA_ID, 0, { status: StepStatus.Succeeded }),
      ];
      const instance = SagaInstanceBuilder.aSaga()
        .with({
          direction: StepDirection.Compensate,
          status: SagaStatus.Compensating,
          currentStep: 1,
          lastErrorCode: 'SOLD_OUT',
          lastErrorDetail: 'detail',
          attempts: 2,
        })
        .build();

      const next = instance.withSteps(steps).completeCompensation(0, at(9));

      expect(next.direction).toBe(StepDirection.Compensate);
      expect(next.status).toBe(SagaStatus.Compensating);
      expect(next.currentStep).toBe(0);
      expect(next.attempts).toBe(0);
      expect(next.lastErrorCode).toBe('SOLD_OUT');
      expect(next.lastErrorDetail).toBe('detail');
    });

    it('completeCompensation ends in Compensated when nothing is left to undo', () => {
      const instance = SagaInstanceBuilder.aSaga()
        .with({
          direction: StepDirection.Compensate,
          status: SagaStatus.Compensating,
          currentStep: 0,
        })
        .build();

      const next = instance.completeCompensation(-1, at(9));

      expect(next.status).toBe(SagaStatus.Compensated);
    });

    it.each([
      [
        'running with its lease expired past the grace',
        { status: SagaStatus.Running, leaseUntil: at(-10) },
        true,
      ],
      [
        'running with its lease expired within the grace',
        { status: SagaStatus.Running, leaseUntil: at(-5) },
        false,
      ],
      [
        'compensating without a lease',
        { status: SagaStatus.Compensating, leaseUntil: null },
        true,
      ],
      [
        'suspended with its retry overdue past the grace',
        { status: SagaStatus.Suspended, nextAttemptAt: at(-10) },
        true,
      ],
      [
        'suspended with its retry due within the grace',
        { status: SagaStatus.Suspended, nextAttemptAt: at(-5) },
        false,
      ],
      [
        'waiting for a person',
        { status: SagaStatus.RequiresIntervention, leaseUntil: null },
        false,
      ],
    ] as const)('abandoned: %s is %s', (_, patch, expected) => {
      const instance = SagaInstanceBuilder.aSaga().with(patch).build();

      expect(instance.abandoned(at(0), 10)).toBe(expected);
    });

    it('intervene retries a stopped compensation by compensating again', () => {
      const instance = SagaInstanceBuilder.aSaga()
        .with({
          status: SagaStatus.CompensationFailed,
          direction: StepDirection.Compensate,
          attempts: 4,
        })
        .build();

      const next = instance.intervene(SagaIntervention.Retry, 'fixed', at(1));

      expect(next.status).toBe(SagaStatus.Compensating);
      expect(next.attempts).toBe(0);
    });

    it('intervene compensates a saga stopped forward from its current step down', () => {
      const instance = SagaInstanceBuilder.aSaga()
        .with({ status: SagaStatus.RequiresIntervention, currentStep: 1 })
        .build()
        .withSteps([
          SagaInstanceBuilder.aStep(SAGA_ID, 0, {
            status: StepStatus.Succeeded,
          }),
          SagaInstanceBuilder.aStep(SAGA_ID, 1, {
            status: StepStatus.Uncertain,
          }),
        ]);

      const next = instance.intervene(
        SagaIntervention.Compensate,
        'undo it',
        at(1),
      );

      expect(next.status).toBe(SagaStatus.Compensating);
      expect(next.currentStep).toBe(1);
      expect(next.lastErrorCode).toBe(SagaErrorCode.CompensationRequested);
      expect(next.lastErrorDetail).toBe('undo it');
    });

    it('intervene resolves a stopped saga and keeps the reason', () => {
      const instance = SagaInstanceBuilder.aSaga()
        .with({ status: SagaStatus.RequiresIntervention })
        .build();

      const next = instance.intervene(SagaIntervention.Resolve, 'done', at(1));

      expect(next.status).toBe(SagaStatus.Resolved);
      expect(next.isFinished()).toBe(true);
      expect(next.lastErrorDetail).toBe('done');
    });

    it.each([
      [
        'a running saga',
        { status: SagaStatus.Running },
        SagaIntervention.Retry,
      ],
      [
        'a failed compensation',
        {
          status: SagaStatus.CompensationFailed,
          direction: StepDirection.Compensate,
        },
        SagaIntervention.Compensate,
      ],
    ] as const)('intervene rejects %s', (_, patch, intervention) => {
      const instance = SagaInstanceBuilder.aSaga().with(patch).build();

      expect(codeOf(() => instance.intervene(intervention, 'x', at(1)))).toBe(
        SagaErrorCode.InvalidState,
      );
    });

    it('suspend pauses with the backoff and keeps the suspension start', () => {
      const instance = SagaInstanceBuilder.aSaga().build();

      const first = instance.suspend('TRANSIENT', 'timeout', at(100), POLICY);

      expect(first.status).toBe(SagaStatus.Suspended);
      expect(first.attempts).toBe(1);
      expect(first.suspendedSince).toEqual(at(100));
      expect(first.nextAttemptAt).toEqual(at(600));
      expect(first.lastErrorCode).toBe('TRANSIENT');
      expect(first.lastErrorDetail).toBe('timeout');

      const second = first.suspend('TRANSIENT', 'timeout', at(700), POLICY);
      expect(second.attempts).toBe(2);
      expect(second.suspendedSince).toEqual(at(100));
      expect(second.status).toBe(SagaStatus.Suspended);
    });

    it('suspend requires intervention when attempts are exceeded and keeps the start', () => {
      const exhausted = SagaInstanceBuilder.aSaga()
        .with({ attempts: 2, suspendedSince: at(100) })
        .build()
        .suspend('TRANSIENT', null, at(200), POLICY);

      expect(exhausted.status).toBe(SagaStatus.RequiresIntervention);
      expect(exhausted.nextAttemptAt).toBeNull();
      expect(exhausted.suspendedSince).toEqual(at(100));
    });

    it('suspend requires intervention when the maximum age is exceeded', () => {
      const aged = SagaInstanceBuilder.aSaga()
        .with({ suspendedSince: at(0) })
        .build()
        .suspend('TRANSIENT', null, at(10_000), POLICY);

      expect(aged.status).toBe(SagaStatus.RequiresIntervention);
      expect(aged.nextAttemptAt).toBeNull();
    });

    it('withVersion and withLease change only their field', () => {
      const instance = SagaInstanceBuilder.aSaga().build();

      expect(instance.withVersion(4).version).toBe(4);
      expect(instance.withLease('other', at(9)).leaseToken).toBe('other');
      expect(instance.withLease(null, null).leaseUntil).toBeNull();
    });

    it('rehydrate returns the same fields', () => {
      const instance = SagaInstanceBuilder.aSaga().build();

      expect(SagaInstance.rehydrate(instance.toProps()).toProps()).toEqual(
        instance.toProps(),
      );
    });
  });
});

describe('SagaInstance step journal', () => {
  const SAGA_ID = SagaInstanceBuilder.DEFAULT_ID;
  const forward0 = SagaInstanceBuilder.aStep(SAGA_ID, 0, {
    status: StepStatus.Succeeded,
  });
  const forward1 = SagaInstanceBuilder.aStep(SAGA_ID, 1, {
    status: StepStatus.Dispatched,
  });

  it('entry locates the entry by step and direction', () => {
    const log = SagaInstanceBuilder.aSaga()
      .build()
      .withSteps([forward0, forward1]);

    expect(log.entry(1, StepDirection.Forward)).toEqual(forward1);
    expect(log.entry(1, StepDirection.Compensate)).toBeNull();
    expect(log.entry(5, StepDirection.Forward)).toBeNull();
  });

  it('withEntry replaces the existing entry of the same step and direction', () => {
    const log = SagaInstanceBuilder.aSaga()
      .build()
      .withSteps([forward0, forward1]);
    const done = {
      ...forward1,
      status: StepStatus.Succeeded,
      output: { id: 'x' },
    };

    const updated = log.withEntry(done);

    expect(updated.steps).toEqual([forward0, done]);
    expect(log.steps).toEqual([forward0, forward1]);
  });

  it('withEntry appends a new entry at the end', () => {
    const log = SagaInstanceBuilder.aSaga().build().withSteps([forward0]);
    const compensation = SagaInstanceBuilder.aStep(SAGA_ID, 0, {
      direction: StepDirection.Compensate,
    });

    expect(log.withEntry(compensation).steps).toEqual([forward0, compensation]);
  });
});

function codeOf(action: () => void): SagaErrorCode | undefined {
  try {
    action();
    return undefined;
  } catch (error) {
    return error instanceof SagaError ? error.code : undefined;
  }
}

describe('SagaInstance JSON values', () => {
  describe('assertSerializable', () => {
    it.each([
      ['a bigint', { big: BigInt(1) }],
      ['a function', { run: () => 1 }],
      ['a Map', { map: new Map() }],
      [
        'a cycle',
        (() => {
          const cycle: Record<string, unknown> = {};
          cycle.self = cycle;
          return cycle;
        })(),
      ],
      ['an undefined inside an array', [1, undefined]],
    ])('rejects %s with InvalidState', (_label, value) => {
      expect(codeOf(() => SagaInstance.assertJson(value))).toBe(
        SagaErrorCode.InvalidState,
      );
    });

    it('accepts a top-level undefined', () => {
      expect(() => SagaInstance.assertJson(undefined)).not.toThrow();
    });

    it('accepts a JSON value with its shape intact', () => {
      expect(() =>
        SagaInstance.assertJson({
          a: [1, 'x', null, true],
          b: { c: 2 },
        }),
      ).not.toThrow();
    });
  });

  describe('clone', () => {
    it('returns a copy independent of the original', () => {
      const original = { list: [1, { deep: 'value' }] };

      const copy = SagaInstance.clone(original);
      copy.list[1] = { deep: 'changed' };

      expect(original.list[1]).toEqual({ deep: 'value' });
      expect(copy).not.toBe(original);
    });

    it('keeps top-level undefined', () => {
      expect(SagaInstance.clone(undefined)).toBeUndefined();
    });
  });

  describe('digest', () => {
    it('is equal with the keys in another order', () => {
      expect(SagaInstance.digest({ a: 1, b: { c: 2, d: 3 } })).toBe(
        SagaInstance.digest({ b: { d: 3, c: 2 }, a: 1 }),
      );
    });

    it('changes with another value', () => {
      expect(SagaInstance.digest({ a: 1 })).not.toBe(
        SagaInstance.digest({ a: 2 }),
      );
    });
  });
});

class SoldOutError extends PlatformError {
  override readonly code = 'SHOP.SOLD_OUT';

  constructor() {
    super('out of stock');
  }
}

describe('SagaInstance.errorDetail', () => {
  it('gives the code and message of a platform error', () => {
    expect(SagaInstance.errorDetail(new SoldOutError())).toBe(
      'SHOP.SOLD_OUT: out of stock',
    );
  });

  it('gives the name and message of any other error', () => {
    expect(SagaInstance.errorDetail(new TypeError('bad type'))).toBe(
      'TypeError: bad type',
    );
  });

  it('describes any other value by its type', () => {
    expect(SagaInstance.errorDetail('loose text')).toBe('thrown string');
  });

  it('truncates a long text to 300 characters with an ellipsis', () => {
    const detail = SagaInstance.errorDetail(new Error('x'.repeat(1000)));

    expect(detail).toHaveLength(SagaInstance.MAX_ERROR_DETAIL_LENGTH);
    expect(detail.endsWith('…')).toBe(true);
  });
});
