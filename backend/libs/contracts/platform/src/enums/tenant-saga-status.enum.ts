/** Status of a saga of a tenant, as the company console reads it. */
export enum TenantSagaStatus {
  Running = 'running',
  Suspended = 'suspended',
  Compensating = 'compensating',
  Completed = 'completed',
  Compensated = 'compensated',
  CompensationFailed = 'compensation_failed',
  /** Needs a person: the saga cannot complete or compensate on its own. */
  RequiresIntervention = 'requires_intervention',
  /** A person settled the saga by hand. */
  Resolved = 'resolved',
}
