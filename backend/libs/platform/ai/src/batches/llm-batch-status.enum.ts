/** Where a batch of model calls stands. */
export enum LlmBatchStatus {
  InProgress = 'in_progress',
  Canceling = 'canceling',
  Ended = 'ended',
}
