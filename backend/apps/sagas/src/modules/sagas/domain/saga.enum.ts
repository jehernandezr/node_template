/** Life cycle of a saga instance. */
export enum SagaStatus {
  Running = 'running',
  Suspended = 'suspended',
  Compensating = 'compensating',
  Completed = 'completed',
  Compensated = 'compensated',
  CompensationFailed = 'compensation_failed',
  /** Needs a person: the saga cannot complete or compensate on its own. */
  RequiresIntervention = 'requires_intervention',
  /** A person settled the saga by hand after it stopped; nothing runs it again. */
  Resolved = 'resolved',
}

/** Status of an attempt saved in the step journal. */
export enum StepStatus {
  /** Written before the RPC; the result is not known yet. */
  Dispatched = 'dispatched',
  Succeeded = 'succeeded',
  /** Definitive business error: the RPC was not applied. */
  Failed = 'failed',
  /** Transient failure, unknown result or protocol violation: the RPC may have applied. */
  Uncertain = 'uncertain',
}

/** Whether the saga advances or undoes the steps already completed. */
export enum StepDirection {
  Forward = 'forward',
  Compensate = 'compensate',
}

/** Notable transitions that the engine publishes. */
export enum SagaEventKind {
  Completed = 'completed',
  Compensated = 'compensated',
  CompensationFailed = 'compensation_failed',
  RequiresIntervention = 'requires_intervention',
  Suspended = 'suspended',
  /** Alert: a participant broke the protocol; the step is treated as uncertain. */
  ProtocolViolation = 'protocol_violation',
}

/** Names of the scheduled saga jobs. */
export enum SagaJob {
  Recovery = 'saga.recovery',
  Retention = 'saga.retention',
}

/** Names of the engine's spans. */
export enum SagaSpan {
  Step = 'saga.step',
}

/** Attributes of the span of each saga step. */
export enum SagaSpanAttribute {
  SagaType = 'platform.saga.type',
  SagaId = 'platform.saga.id',
  StepIndex = 'platform.saga.step',
  Direction = 'platform.saga.direction',
  Call = 'platform.saga.call',
}

/** Kind of issue found when validating the sagas at startup. */
export enum SagaIssueCode {
  /** Two definitions declare the same `type`. */
  TypeMismatch = 'type-mismatch',
  /** The step's call is not in the contract registry. */
  UnregisteredCall = 'unregistered-call',
  /** The compensation RPC is not in the contract registry. */
  UnregisteredCompensation = 'unregistered-compensation',
  /** The step's compensation differs from the contract's `compensatedBy`. */
  CompensationMismatch = 'compensation-mismatch',
  /** A step that is not forward-only changes data and its contract declares no compensation. */
  MissingCompensation = 'missing-compensation',
  /** A forward-only step is not idempotent, so it cannot be retried until it completes. */
  NotIdempotentForwardOnly = 'not-idempotent-forward-only',
  /** A compensation is not idempotent, so it cannot be retried with the same key. */
  NotIdempotentCompensation = 'not-idempotent-compensation',
  /** The default budget of an RPC (attempts and waits) exceeds `maxStepDurationMs`. */
  StepBudgetExceeded = 'step-budget-exceeded',
  /** The saga's `maxLifetimeMs` plus the longest suspension does not fit in the time participants keep an RPC's result. */
  LifetimeExceedsRetention = 'lifetime-exceeds-retention',
}
