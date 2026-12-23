import { LlmMessages } from './llm-messages.ts';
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

  /**
   * Sends one turn and passes the answer's text to `onText` as the model writes it, for a client that shows it live.
   * A provider that cannot stream gives the whole text in one piece; this is what the base class does.
   * @param request Model, system prompt, conversation, tools and output schema.
   * @param onText Receives each new piece of text, in order.
   * @returns The whole answer and its usage, as `complete` gives it.
   * @throws AiError the same as `complete`.
   */
  async stream(
    request: LlmRequest,
    onText: (delta: string) => void,
  ): Promise<LlmReply> {
    const reply = await this.complete(request);
    const text = LlmMessages.textOf(reply.message);
    if (text.length > 0) {
      onText(text);
    }
    return reply;
  }
}
