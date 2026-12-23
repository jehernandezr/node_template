import type { AiEffort } from './ai-effort.enum.ts';
import type { AiModel } from './ai-model.enum.ts';
import type { LlmBlockType } from './llm-block-type.enum.ts';
import type { LlmRole } from './llm-role.enum.ts';
import type { LlmStopReason } from './llm-stop-reason.enum.ts';

/** Text written by the user or the model. */
export interface LlmTextBlock {
  readonly type: LlmBlockType.Text;
  readonly text: string;
}

/** The model asks to run a tool with an input. */
export interface LlmToolCallBlock {
  readonly type: LlmBlockType.ToolCall;
  readonly id: string;
  readonly name: string;
  readonly input: unknown;
}

/** What a tool returned, sent back in a user message. */
export interface LlmToolResultBlock {
  readonly type: LlmBlockType.ToolResult;
  readonly callId: string;
  readonly content: string;
  readonly isError: boolean;
}

/** One piece of a message. */
export type LlmBlock = LlmTextBlock | LlmToolCallBlock | LlmToolResultBlock;

/**
 * A message of the conversation. A message the provider produced keeps its `providerContent` and is sent back as it
 * came, so the model's reasoning between tool calls is preserved.
 */
export interface LlmMessage {
  readonly role: LlmRole;
  readonly content: readonly LlmBlock[];
  readonly providerContent?: unknown;
}

/** A tool the model may call, with the JSON schema of its input. */
export interface LlmToolSpec {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: Readonly<Record<string, unknown>>;
}

/**
 * A call to the model. The system prompt and the tools come first and stay the same across calls, so the provider
 * caches them; what varies goes in the messages.
 */
export interface LlmRequest {
  readonly model: AiModel;
  readonly system: string;
  readonly messages: readonly LlmMessage[];
  readonly maxTokens: number;
  readonly effort?: AiEffort;
  readonly tools?: readonly LlmToolSpec[];
  readonly outputSchema?: Readonly<Record<string, unknown>>;
}

/** Tokens a call used, as the provider bills them. */
export interface LlmUsage {
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly cacheReadTokens: number;
  readonly cacheWriteTokens: number;
}

/** The model's answer: the message to keep in the conversation, why it stopped and what it cost. */
export interface LlmReply {
  readonly message: LlmMessage;
  readonly stopReason: LlmStopReason;
  readonly model: string;
  readonly usage: LlmUsage;
  readonly refusalCategory: string | null;
}
