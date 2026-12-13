import { SagaInstance } from '../../application/saga-instance.ts';
import type { SagaInstanceProps } from '../../application/saga-instance.ts';
import { SagaStatus } from '../../domain/saga.enum.ts';
import { StepDirection } from '../../domain/saga.enum.ts';
import type { StepLogEntry } from '../../application/saga-instance.ts';
import { StepStatus } from '../../domain/saga.enum.ts';

/** Builds test instances and log entries, with valid defaults. */
export class SagaInstanceBuilder {
  static readonly NOW = new Date('2026-01-01T00:00:00.000Z');
  static readonly DEFAULT_ID = '0193f1c2-0000-7000-8000-0000000000a1';

  private constructor(private props: SagaInstanceProps) {}

  static aSaga(): SagaInstanceBuilder {
    const now = SagaInstanceBuilder.NOW;
    return new SagaInstanceBuilder({
      id: SagaInstanceBuilder.DEFAULT_ID,
      type: 'tenant.onboarding',
      idempotencyKey: null,
      status: SagaStatus.Running,
      state: { name: 'acme' },
      currentStep: 0,
      stepCount: 3,
      direction: StepDirection.Forward,
      version: 0,
      leaseToken: null,
      leaseUntil: null,
      nextAttemptAt: null,
      attempts: 0,
      suspendedSince: null,
      deadlineAt: null,
      lastErrorCode: null,
      lastErrorDetail: null,
      context: null,
      inputDigest: 'digest',
      createdAt: now,
      updatedAt: now,
    });
  }

  /**
   * Log entry of a step, forward and in `Dispatched` by default. A forward entry records a ready compensation
   * `svc.undo<index>.v1`; a compensation entry records none.
   */
  static aStep(
    sagaId: string,
    stepIndex: number,
    overrides: Partial<StepLogEntry> = {},
  ): StepLogEntry {
    const direction = overrides.direction ?? StepDirection.Forward;
    return {
      sagaId,
      stepIndex,
      callId: `svc.step${stepIndex}.v1`,
      direction,
      status: StepStatus.Dispatched,
      idempotencyKey: SagaInstance.stepKey(sagaId, stepIndex, direction),
      input: { step: stepIndex },
      output: undefined,
      errorCode: null,
      traceparent: null,
      startedAt: SagaInstanceBuilder.NOW,
      finishedAt: null,
      forwardOnly: false,
      compensationCallId:
        direction === StepDirection.Forward ? `svc.undo${stepIndex}.v1` : null,
      compensationInput:
        direction === StepDirection.Forward ? { undo: stepIndex } : undefined,
      compensationReady: direction === StepDirection.Forward,
      ...overrides,
    };
  }

  with(patch: Partial<SagaInstanceProps>): SagaInstanceBuilder {
    return new SagaInstanceBuilder({ ...this.props, ...patch });
  }

  build(): SagaInstance {
    return SagaInstance.rehydrate(this.props);
  }
}
