import type { AiEffort } from '../llm/ai-effort.enum.ts';
import type { AiModel } from '../llm/ai-model.enum.ts';
import type { LlmMessage } from '../llm/llm-types.ts';
import type { AiTool } from './ai-tool.ts';

/** What a tool loop runs: the model, its instructions, the tools it may call and the conversation so far. */
export interface AiConversation {
  readonly purpose: string;
  readonly model: AiModel;
  readonly system: string;
  readonly tools: readonly AiTool[];
  readonly messages: readonly LlmMessage[];
  readonly effort?: AiEffort;
  readonly maxTokens?: number;
  readonly maxTurns?: number;
}
