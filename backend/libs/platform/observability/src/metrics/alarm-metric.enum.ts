/** Counters that CloudWatch alarms watch, written as embedded metric format lines (ADR 0046). */
export enum AlarmMetric {
  /** A saga stopped in `RequiresIntervention` or `CompensationFailed` and waits for a person. */
  SagasAwaitingIntervention = 'SagasAwaitingIntervention',
  /** A request a Lambda API answered with a 5xx status. */
  HttpServerErrors = 'HttpServerErrors',
  /** An approved charge that matches no attempt arrived for an invoice that was already paid (billing). */
  UnexpectedPayments = 'UnexpectedPayments',
  /** A run of a scheduled job threw, or reported items it could not handle. */
  ScheduledJobFailures = 'ScheduledJobFailures',
}

/** Dimensions an alarm counter may add to `Service`, each also published as its own metric. */
export enum AlarmDimension {
  /** The name of the scheduled job of `ScheduledJobFailures`. */
  Job = 'Job',
}
