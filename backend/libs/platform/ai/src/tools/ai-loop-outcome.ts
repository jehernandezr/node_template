import type { LlmMessage, LlmToolCallBlock } from '../llm/llm-types.ts';

/** The model answered: its text and the whole conversation, to continue it later. */
export interface AiLoopAnswer {
  readonly answer: string;
  readonly pending: null;
  readonly messages: readonly LlmMessage[];
}

/**
 * The model called a tool that needs the user's confirmation. The caller asks the user and passes the decision to
 * `AiToolLoop.confirm` with these messages.
 */
export interface AiLoopPending {
  readonly answer: null;
  readonly pending: LlmToolCallBlock;
  readonly messages: readonly LlmMessage[];
}

/** How a run of the tool loop ended. */
export type AiLoopOutcome = AiLoopAnswer | AiLoopPending;
