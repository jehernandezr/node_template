import type { LlmReply, LlmRequest } from './llm-types.ts';

/** Port to a language model. A refusal is a reply with `LlmStopReason.Refusal`, not an error. */
export abstract class LlmProvider {
  /**
   * Sends one turn of a conversation and waits for the whole answer.
   * @param request Model, system prompt, conversation, tools and output schema.
   * @returns The answer and its usage.
   * @throws AiError `PROVIDER_UNAVAILABLE` when the provider fails or limits the rate, `REQUEST_REJECTED` when it refuses
   *   the request.
   */
  abstract complete(request: LlmRequest): Promise<LlmReply>;
}
