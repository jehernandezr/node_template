import { SpanKind } from '@opentelemetry/api';
import type { Tracing } from '@platform/observability';
import { GenAiAttribute } from './gen-ai-attribute.enum.ts';
import { LlmProvider } from './llm-provider.ts';
import type { LlmReply, LlmRequest } from './llm-types.ts';

/**
 * `LlmProvider` that wraps each call in a client span named `chat <model>`, with the OpenTelemetry GenAI attributes:
 * the provider, the model asked for and the one that answered, why it stopped and the tokens. The prompt and the
 * answer are not recorded, so a trace holds no conversation. A failed call marks the span with the error code.
 */
export class TracedLlmProvider extends LlmProvider {
  /**
   * @param inner The provider that makes the call.
   * @param tracing The platform's spans.
   * @param providerName Name of the provider in the spans, such as `anthropic`.
   */
  constructor(
    private readonly inner: LlmProvider,
    private readonly tracing: Tracing,
    private readonly providerName: string,
  ) {
    super();
  }

  /**
   * Makes the call inside its span.
   * @param request Model, system prompt, conversation, tools and output schema.
   * @returns The inner provider's answer.
   * @throws AiError what the inner provider throws, after recording it on the span.
   */
  complete(request: LlmRequest): Promise<LlmReply> {
    return this.tracing.withSpan(
      `chat ${request.model}`,
      async (span) => {
        const reply = await this.inner.complete(request);
        span.setAttributes({
          [GenAiAttribute.ResponseModel]: reply.model,
          [GenAiAttribute.ResponseFinishReasons]: [reply.stopReason],
          [GenAiAttribute.InputTokens]: reply.usage.inputTokens,
          [GenAiAttribute.OutputTokens]: reply.usage.outputTokens,
          [GenAiAttribute.CacheReadTokens]: reply.usage.cacheReadTokens,
          [GenAiAttribute.CacheWriteTokens]: reply.usage.cacheWriteTokens,
        });
        return reply;
      },
      {
        kind: SpanKind.CLIENT,
        attributes: {
          [GenAiAttribute.OperationName]: 'chat',
          [GenAiAttribute.ProviderName]: this.providerName,
          [GenAiAttribute.RequestModel]: request.model,
          [GenAiAttribute.RequestMaxTokens]: request.maxTokens,
        },
      },
    );
  }
}
