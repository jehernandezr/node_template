import type { LlmStopReason } from '../llm/llm-stop-reason.enum.ts';
import type { LlmUsage } from '../llm/llm-types.ts';

/**
 * One model call as the service keeps it for audit and support: who and what for, the model, the last user text and
 * the answer with their personal data replaced by placeholders, the tools the model asked for, why it stopped and the
 * tokens.
 */
export interface AiInteraction {
  readonly tenantId: string;
  readonly userId: string | null;
  readonly purpose: string;
  readonly model: string;
  readonly input: string;
  readonly output: string;
  readonly toolCalls: readonly string[];
  readonly stopReason: LlmStopReason;
  readonly usage: LlmUsage;
}
