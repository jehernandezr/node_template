import type { LlmReply, LlmRequest } from '../llm/llm-types.ts';
import type { LlmBatchOutcome } from './llm-batch-outcome.enum.ts';
import type { LlmBatchStatus } from './llm-batch-status.enum.ts';

/** One request of a batch, with the id its result comes back under. */
export interface LlmBatchItem {
  readonly customId: string;
  readonly request: LlmRequest;
}

/** A batch and how many of its requests are in each state. */
export interface LlmBatch {
  readonly id: string;
  readonly status: LlmBatchStatus;
  readonly processing: number;
  readonly succeeded: number;
  readonly errored: number;
  readonly canceled: number;
  readonly expired: number;
}

/** The result of one request: the reply when it succeeded, what went wrong otherwise. */
export interface LlmBatchResult {
  readonly customId: string;
  readonly outcome: LlmBatchOutcome;
  readonly reply: LlmReply | null;
  readonly error: string | null;
}
