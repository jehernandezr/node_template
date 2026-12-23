import { AiError, LlmProvider, type LlmReply } from '@platform/ai';

/** A model provider that never answers, as when it times out or limits the rate. */
export class UnavailableLlmProvider extends LlmProvider {
  override async complete(): Promise<LlmReply> {
    throw AiError.providerUnavailable('timeout');
  }
}
