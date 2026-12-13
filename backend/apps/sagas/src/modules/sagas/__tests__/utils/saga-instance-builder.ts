import { SagaType } from '@contracts/sagas';
import type { Clock, IdGenerator } from '@platform/kernel';
import { SagaInstance } from '../../application/saga-instance.ts';
import type {
  SagaInstanceProps,
  StepLogEntry,
} from '../../application/saga-instance.ts';
import {
  SagaStatus,
  StepDirection,
  StepStatus,
} from '../../domain/saga.enum.ts';

/**
 * Builds test instances and log entries with valid defaults. Ids come from the given `IdGenerator` and times from the
 * given `Clock`: `sagaId` is the saga a test is about, and `anotherId` gives the id of any other saga.
 */
export class SagaInstanceBuilder {
  private constructor(
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
    private readonly subject: { id: string | null },
    private readonly props: SagaInstanceProps | null,
  ) {}

  /**
   * A builder whose instances take their ids from `ids` and their times from `clock`.
   * @param clock Time of the new instances and steps.
   * @param ids Source of the saga ids.
   * @returns The builder. Its `sagaId` is drawn from `ids` when first used.
   */
  static using(clock: Clock, ids: IdGenerator): SagaInstanceBuilder {
    return new SagaInstanceBuilder(clock, ids, { id: null }, null);
  }

  /**
   * Id of the saga the test is about, which `aSaga` uses unless a test sets another.
   * @returns The id, drawn from the source on first use.
   */
  get sagaId(): string {
    this.subject.id ??= this.ids.next().toString();
    return this.subject.id;
  }

  /**
   * Another saga id from the same source.
   * @returns A fresh id.
   */
  anotherId(): string {
    return this.ids.next().toString();
  }

  /**
   * A running onboarding saga at its first step, created now.
   * @returns The builder of that instance.
   */
  aSaga(): SagaInstanceBuilder {
    const now = this.clock.now();
    return this.over({
      id: this.sagaId,
      type: SagaType.TenantOnboarding,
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
   * Log entry of a step, forward and in `Dispatched` by default, started now. A forward entry records a ready
   * compensation `svc.undo<index>.v1`; a compensation entry records none.
   * @param sagaId Saga of the entry.
   * @param stepIndex Index of the step.
   * @param overrides What the test changes.
   * @returns The entry.
   */
  aStep(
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
      startedAt: this.clock.now(),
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

  /**
   * The instance with the given changes.
   * @param patch What the test changes.
   * @returns The builder of the changed instance.
   */
  with(patch: Partial<SagaInstanceProps>): SagaInstanceBuilder {
    return this.over({ ...this.started(), ...patch });
  }

  /**
   * The instance.
   * @returns The rehydrated instance.
   */
  build(): SagaInstance {
    return SagaInstance.rehydrate(this.started());
  }

  private over(props: SagaInstanceProps): SagaInstanceBuilder {
    return new SagaInstanceBuilder(this.clock, this.ids, this.subject, props);
  }

  private started(): SagaInstanceProps {
    return this.props ?? this.aSaga().started();
  }
}
