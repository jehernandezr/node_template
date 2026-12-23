import type Anthropic from '@anthropic-ai/sdk';
import type {
  BetaMessageBatch,
  BetaMessageBatchIndividualResponse,
} from '@anthropic-ai/sdk/resources/beta/messages/batches';
import { AiError } from '../errors/ai-error.ts';
import { LlmBatchOutcome } from '../batches/llm-batch-outcome.enum.ts';
import { LlmBatchStatus } from '../batches/llm-batch-status.enum.ts';
import type {
  LlmBatch,
  LlmBatchItem,
  LlmBatchResult,
} from '../batches/llm-batch-types.ts';
import { LlmBatches } from '../batches/llm-batches.ts';
import { AnthropicLlmProvider } from './anthropic-llm-provider.ts';

const STATUSES: Record<BetaMessageBatch['processing_status'], LlmBatchStatus> =
  {
    in_progress: LlmBatchStatus.InProgress,
    canceling: LlmBatchStatus.Canceling,
    ended: LlmBatchStatus.Ended,
  };

/**
 * `LlmBatches` over the Message Batches API of Claude. Each request takes the same parameters as a single call, except
 * the server-side fallback, which a batch does not accept; the results are read as the API's JSONL stream.
 */
export class AnthropicLlmBatches extends LlmBatches {
  /**
   * @param client The Anthropic client of the service.
   */
  constructor(private readonly client: Anthropic) {
    super();
  }

  /**
   * Creates the batch at the API, which answers within a day at half the price.
   * @param items The requests, each with an id unique in the batch.
   * @returns The batch in progress.
   * @throws AiError `REQUEST_REJECTED`, `PROVIDER_UNAVAILABLE`.
   */
  async submit(items: readonly LlmBatchItem[]): Promise<LlmBatch> {
    return AnthropicLlmBatches.batchOf(
      await this.call(() =>
        this.client.beta.messages.batches.create({
          requests: items.map((item) => ({
            custom_id: item.customId,
            params: AnthropicLlmProvider.paramsOf(item.request, false),
          })),
        }),
      ),
    );
  }

  /**
   * Reads the batch from the API, with how many requests are in each state.
   * @param batchId Id the submit returned.
   * @returns The batch.
   * @throws AiError `REQUEST_REJECTED`, `PROVIDER_UNAVAILABLE`.
   */
  async find(batchId: string): Promise<LlmBatch> {
    return AnthropicLlmBatches.batchOf(
      await this.call(() =>
        this.client.beta.messages.batches.retrieve(batchId),
      ),
    );
  }

  /**
   * Reads every result of an ended batch.
   * @param batchId Id the submit returned.
   * @returns One result per request.
   * @throws AiError `REQUEST_REJECTED`, `PROVIDER_UNAVAILABLE`.
   */
  async results(batchId: string): Promise<readonly LlmBatchResult[]> {
    const batch = await this.find(batchId);
    if (batch.status !== LlmBatchStatus.Ended) {
      throw AiError.requestRejected(
        `batch ${batchId} is still ${batch.status}`,
      );
    }
    return this.call(async () => {
      const results: LlmBatchResult[] = [];
      for await (const response of await this.client.beta.messages.batches.results(
        batchId,
      )) {
        results.push(AnthropicLlmBatches.resultOf(response));
      }
      return results;
    });
  }

  /**
   * Asks the API to stop the batch; requests already answered keep their results.
   * @param batchId Id the submit returned.
   * @returns The batch, canceling or ended.
   * @throws AiError `REQUEST_REJECTED`, `PROVIDER_UNAVAILABLE`.
   */
  async cancel(batchId: string): Promise<LlmBatch> {
    return AnthropicLlmBatches.batchOf(
      await this.call(() => this.client.beta.messages.batches.cancel(batchId)),
    );
  }

  private async call<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      throw AnthropicLlmProvider.errorOf(error);
    }
  }

  private static batchOf(batch: BetaMessageBatch): LlmBatch {
    return {
      id: batch.id,
      status: STATUSES[batch.processing_status],
      processing: batch.request_counts.processing,
      succeeded: batch.request_counts.succeeded,
      errored: batch.request_counts.errored,
      canceled: batch.request_counts.canceled,
      expired: batch.request_counts.expired,
    };
  }

  private static resultOf(
    response: BetaMessageBatchIndividualResponse,
  ): LlmBatchResult {
    const result = response.result;
    switch (result.type) {
      case 'succeeded':
        return {
          customId: response.custom_id,
          outcome: LlmBatchOutcome.Succeeded,
          reply: AnthropicLlmProvider.replyOf(result.message),
          error: null,
        };
      case 'errored':
        return {
          customId: response.custom_id,
          outcome: LlmBatchOutcome.Errored,
          reply: null,
          error: `${result.error.error.type}: ${result.error.error.message}`,
        };
      case 'canceled':
        return {
          customId: response.custom_id,
          outcome: LlmBatchOutcome.Canceled,
          reply: null,
          error: null,
        };
      case 'expired':
        return {
          customId: response.custom_id,
          outcome: LlmBatchOutcome.Expired,
          reply: null,
          error: null,
        };
    }
  }
}
