import type {
  LlmBatch,
  LlmBatchItem,
  LlmBatchResult,
} from './llm-batch-types.ts';

/**
 * Port to the batch interface of a model provider: many calls sent at once, answered within a day at half the price,
 * for work nobody waits for, such as classifying a backlog or summarizing a month of tickets. A long job submits the
 * batch, keeps its id in its checkpoint and reads the results once it ended.
 */
export abstract class LlmBatches {
  /**
   * Sends the requests as one batch.
   * @param items The requests, each with an id unique in the batch.
   * @returns The batch in progress.
   * @throws AiError `REQUEST_REJECTED` for an empty batch or a repeated id, `PROVIDER_UNAVAILABLE`.
   */
  abstract submit(items: readonly LlmBatchItem[]): Promise<LlmBatch>;

  /**
   * Reads where a batch stands.
   * @param batchId Id the submit returned.
   * @returns The batch.
   * @throws AiError `REQUEST_REJECTED` for an unknown batch, `PROVIDER_UNAVAILABLE`.
   */
  abstract find(batchId: string): Promise<LlmBatch>;

  /**
   * Reads the results of a batch that ended.
   * @param batchId Id the submit returned.
   * @returns One result per request, in any order.
   * @throws AiError `REQUEST_REJECTED` for an unknown batch or one still in progress, `PROVIDER_UNAVAILABLE`.
   */
  abstract results(batchId: string): Promise<readonly LlmBatchResult[]>;

  /**
   * Asks the provider to stop a batch; requests already answered keep their results.
   * @param batchId Id the submit returned.
   * @returns The batch, canceling or ended.
   * @throws AiError `REQUEST_REJECTED` for an unknown batch, `PROVIDER_UNAVAILABLE`.
   */
  abstract cancel(batchId: string): Promise<LlmBatch>;
}
