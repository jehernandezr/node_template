import type { IdGenerator } from '@platform/kernel';
import { AiError } from '../errors/ai-error.ts';
import { LlmProvider } from '../llm/llm-provider.ts';
import { LlmBatchOutcome } from './llm-batch-outcome.enum.ts';
import { LlmBatchStatus } from './llm-batch-status.enum.ts';
import type {
  LlmBatch,
  LlmBatchItem,
  LlmBatchResult,
} from './llm-batch-types.ts';
import { LlmBatches } from './llm-batches.ts';

/**
 * `LlmBatches` of local runs and tests: a batch runs through a provider when it is submitted and has ended by the time
 * anyone reads it, so the code that polls and reads the results runs the same way as against the provider.
 */
export class ScriptedLlmBatches extends LlmBatches {
  private readonly batches = new Map<
    string,
    { batch: LlmBatch; results: readonly LlmBatchResult[] }
  >();

  /**
   * @param provider Answers each request, usually a `ScriptedLlmProvider`.
   * @param ids Gives the batch ids.
   */
  constructor(
    private readonly provider: LlmProvider,
    private readonly ids: IdGenerator,
  ) {
    super();
  }

  /**
   * Runs every request now and keeps the results; a request that fails is an errored result.
   * @param items The requests, each with an id unique in the batch.
   * @returns The ended batch.
   * @throws AiError `REQUEST_REJECTED` for an empty batch or a repeated id.
   */
  async submit(items: readonly LlmBatchItem[]): Promise<LlmBatch> {
    const customIds = new Set(items.map((item) => item.customId));
    if (items.length === 0 || customIds.size !== items.length) {
      throw AiError.requestRejected(
        'a batch has requests with distinct custom ids',
      );
    }
    const results: LlmBatchResult[] = [];
    for (const item of items) {
      try {
        const reply = await this.provider.complete(item.request);
        results.push({
          customId: item.customId,
          outcome: LlmBatchOutcome.Succeeded,
          reply,
          error: null,
        });
      } catch (error) {
        results.push({
          customId: item.customId,
          outcome: LlmBatchOutcome.Errored,
          reply: null,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
    const succeeded = results.filter(
      (result) => result.outcome === LlmBatchOutcome.Succeeded,
    ).length;
    const batch: LlmBatch = {
      id: this.ids.next().toString(),
      status: LlmBatchStatus.Ended,
      processing: 0,
      succeeded,
      errored: results.length - succeeded,
      canceled: 0,
      expired: 0,
    };
    this.batches.set(batch.id, { batch, results });
    return batch;
  }

  /**
   * Reads a batch submitted here.
   * @param batchId Id the submit returned.
   * @returns The ended batch.
   * @throws AiError `REQUEST_REJECTED` for an unknown batch.
   */
  async find(batchId: string): Promise<LlmBatch> {
    return this.entryOf(batchId).batch;
  }

  /**
   * Reads the results of a batch submitted here.
   * @param batchId Id the submit returned.
   * @returns One result per request, in the order they were sent.
   * @throws AiError `REQUEST_REJECTED` for an unknown batch.
   */
  async results(batchId: string): Promise<readonly LlmBatchResult[]> {
    return this.entryOf(batchId).results;
  }

  /**
   * Does nothing to a batch that already ended, as the provider does.
   * @param batchId Id the submit returned.
   * @returns The ended batch.
   * @throws AiError `REQUEST_REJECTED` for an unknown batch.
   */
  async cancel(batchId: string): Promise<LlmBatch> {
    return this.entryOf(batchId).batch;
  }

  private entryOf(batchId: string): {
    batch: LlmBatch;
    results: readonly LlmBatchResult[];
  } {
    const entry = this.batches.get(batchId);
    if (entry === undefined) {
      throw AiError.requestRejected(`unknown batch ${batchId}`);
    }
    return entry;
  }
}
