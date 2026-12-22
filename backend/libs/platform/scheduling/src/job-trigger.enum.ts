/** What started a job run. */
export enum JobTrigger {
  /** Its schedule, or a wake-up of the service itself. */
  Schedule = 'schedule',
  /** An operator, from the backoffice. */
  Manual = 'manual',
}
