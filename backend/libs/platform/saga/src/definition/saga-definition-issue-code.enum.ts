/** Kind of issue found when validating the sagas at startup. */
export enum SagaDefinitionIssueCode {
  /** Two definitions declare the same `type`. */
  TypeMismatch = 'type-mismatch',
  /** The step's call is not in the contract registry. */
  UnregisteredCall = 'unregistered-call',
  /** The compensation call is not in the contract registry. */
  UnregisteredCompensation = 'unregistered-compensation',
  /** The step's compensation differs from the contract's `compensatedBy`. */
  CompensationMismatch = 'compensation-mismatch',
  /** A step that is not forward-only changes data and its contract declares no compensation. */
  MissingCompensation = 'missing-compensation',
  /** A forward-only step is not idempotent, so it cannot be retried until it completes. */
  NotIdempotentForwardOnly = 'not-idempotent-forward-only',
  /** A compensation is not idempotent, so it cannot be retried with the same key. */
  NotIdempotentCompensation = 'not-idempotent-compensation',
  /** The default budget of a call (attempts and waits) exceeds `maxStepDurationMs`. */
  StepBudgetExceeded = 'step-budget-exceeded',
  /** The saga's `maxLifetimeMs` plus the longest suspension does not fit in the time participants keep a call's result. */
  LifetimeExceedsRetention = 'lifetime-exceeds-retention',
}
