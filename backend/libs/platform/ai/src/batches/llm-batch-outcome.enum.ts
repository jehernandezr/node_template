/** How one request of a batch ended. */
export enum LlmBatchOutcome {
  Succeeded = 'succeeded',
  Errored = 'errored',
  Canceled = 'canceled',
  Expired = 'expired',
}
