/** Counters that CloudWatch alarms watch, written as embedded metric format lines (ADR 0046). */
export enum AlarmMetric {
  /** A saga stopped in `RequiresIntervention` or `CompensationFailed` and waits for a person. */
  SagasAwaitingIntervention = 'SagasAwaitingIntervention',
  /** A request a Lambda API answered with a 5xx status. */
  HttpServerErrors = 'HttpServerErrors',
  /** An approved charge that matches no attempt arrived for an invoice that was already paid (billing). */
  UnexpectedPayments = 'UnexpectedPayments',
}
