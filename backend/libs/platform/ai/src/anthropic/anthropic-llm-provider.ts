import Anthropic from '@anthropic-ai/sdk';
import { transformJSONSchema } from '@anthropic-ai/sdk/lib/transform-json-schema';
import type {
  BetaContentBlock,
  BetaContentBlockParam,
  BetaMessage,
  MessageCreateParamsNonStreaming,
  BetaMessageParam,
  BetaStopReason,
} from '@anthropic-ai/sdk/resources/beta/messages/messages';
import { AiError } from '../errors/ai-error.ts';
import { AiModel } from '../llm/ai-model.enum.ts';
import { LlmBlockType } from '../llm/llm-block-type.enum.ts';
import { LlmProvider } from '../llm/llm-provider.ts';
import { LlmRole } from '../llm/llm-role.enum.ts';
import { LlmStopReason } from '../llm/llm-stop-reason.enum.ts';
import type {
  LlmBlock,
  LlmMessage,
  LlmReply,
  LlmRequest,
} from '../llm/llm-types.ts';

const FALLBACK_BETA = 'server-side-fallback-2026-07-01';
const TRANSIENT_STATUSES = new Set([408, 409, 429]);
const STOP_REASONS: Partial<Record<BetaStopReason, LlmStopReason>> = {
  end_turn: LlmStopReason.EndTurn,
  stop_sequence: LlmStopReason.EndTurn,
  max_tokens: LlmStopReason.MaxTokens,
  model_context_window_exceeded: LlmStopReason.MaxTokens,
  tool_use: LlmStopReason.ToolUse,
  refusal: LlmStopReason.Refusal,
};

/**
 * `LlmProvider` over the Claude API with the Anthropic SDK. The system prompt is cached, tools are strict and a
 * structured answer is constrained by `output_config.format`; both schemas go through the SDK's transform, which keeps
 * what structured outputs accept. On `AiModel.Default` a refusal is retried by the server on
 * the fallback model it picks for the refusal category; an answer still refused comes back as `LlmStopReason.Refusal`.
 * The client keeps its own retries of 408, 409, 429 and 5xx; what still fails is `PROVIDER_UNAVAILABLE`.
 */
export class AnthropicLlmProvider extends LlmProvider {
  constructor(private readonly client: Anthropic) {
    super();
  }

  override async complete(request: LlmRequest): Promise<LlmReply> {
    const message = await this.client.beta.messages
      .create(AnthropicLlmProvider.paramsOf(request))
      .catch((error: unknown) => {
        throw AnthropicLlmProvider.errorOf(error);
      });
    return AnthropicLlmProvider.replyOf(message);
  }

  /**
   * Streams the answer with the SDK's message stream, passing each text delta on, and returns the final message.
   * @param request Model, system prompt, conversation, tools and output schema.
   * @param onText Receives each text delta, in order.
   * @returns The whole answer and its usage.
   * @throws AiError `PROVIDER_UNAVAILABLE`, `REQUEST_REJECTED`.
   */
  override async stream(
    request: LlmRequest,
    onText: (delta: string) => void,
  ): Promise<LlmReply> {
    const stream = this.client.beta.messages.stream(
      AnthropicLlmProvider.paramsOf(request),
    );
    stream.on('text', (delta) => onText(delta));
    const message = await stream.finalMessage().catch((error: unknown) => {
      throw AnthropicLlmProvider.errorOf(error);
    });
    return AnthropicLlmProvider.replyOf(message);
  }

  /**
   * Maps a message of the Claude API to the port's reply.
   * @param message The message the API returned.
   * @returns The reply, with the API's content kept to send back.
   */
  static replyOf(message: BetaMessage): LlmReply {
    return {
      message: {
        role: LlmRole.Assistant,
        content: message.content.flatMap((block) =>
          AnthropicLlmProvider.blockOf(block),
        ),
        providerContent: message.content,
      },
      stopReason:
        (message.stop_reason === null
          ? undefined
          : STOP_REASONS[message.stop_reason]) ?? LlmStopReason.EndTurn,
      model: message.model,
      usage: {
        inputTokens: message.usage.input_tokens,
        outputTokens: message.usage.output_tokens,
        cacheReadTokens: message.usage.cache_read_input_tokens ?? 0,
        cacheWriteTokens: message.usage.cache_creation_input_tokens ?? 0,
      },
      refusalCategory:
        message.stop_reason === 'refusal'
          ? (message.stop_details?.category ?? 'unknown')
          : null,
    };
  }

  /**
   * Maps a request of the port to the Claude API's parameters.
   * @param request The request.
   * @param serverFallback Whether `AiModel.Default` asks for the server-side fallback, which a batch cannot.
   * @returns The parameters of `messages.create`.
   */
  static paramsOf(
    request: LlmRequest,
    serverFallback = true,
  ): MessageCreateParamsNonStreaming {
    const fallback = serverFallback && request.model === AiModel.Default;
    return {
      model: request.model,
      max_tokens: request.maxTokens,
      system: [
        {
          type: 'text',
          text: request.system,
          cache_control: { type: 'ephemeral' },
        },
      ],
      messages: request.messages.map((message) =>
        AnthropicLlmProvider.messageParamOf(message),
      ),
      ...(request.tools === undefined || request.tools.length === 0
        ? {}
        : {
            tools: request.tools.map((tool) => ({
              name: tool.name,
              description: tool.description,
              input_schema: {
                ...transformJSONSchema({ ...tool.inputSchema }),
                type: 'object' as const,
              },
              strict: true,
            })),
          }),
      ...(request.effort === undefined && request.outputSchema === undefined
        ? {}
        : {
            output_config: {
              ...(request.effort === undefined
                ? {}
                : { effort: request.effort }),
              ...(request.outputSchema === undefined
                ? {}
                : {
                    format: {
                      type: 'json_schema' as const,
                      schema: transformJSONSchema({ ...request.outputSchema }),
                    },
                  }),
            },
          }),
      ...(fallback ? { betas: [FALLBACK_BETA], fallbacks: 'default' } : {}),
    };
  }

  private static messageParamOf(message: LlmMessage): BetaMessageParam {
    if (message.providerContent !== undefined) {
      return {
        role: message.role,
        content: message.providerContent as BetaContentBlockParam[],
      };
    }
    return {
      role: message.role,
      content: message.content.map((block): BetaContentBlockParam =>
        block.type === LlmBlockType.Text
          ? { type: 'text', text: block.text }
          : block.type === LlmBlockType.ToolCall
            ? {
                type: 'tool_use',
                id: block.id,
                name: block.name,
                input: block.input,
              }
            : {
                type: 'tool_result',
                tool_use_id: block.callId,
                content: block.content,
                is_error: block.isError,
              },
      ),
    };
  }

  private static blockOf(block: BetaContentBlock): LlmBlock[] {
    if (block.type === 'text') {
      return [{ type: LlmBlockType.Text, text: block.text }];
    }
    if (block.type === 'tool_use') {
      return [
        {
          type: LlmBlockType.ToolCall,
          id: block.id,
          name: block.name,
          input: block.input,
        },
      ];
    }
    return [];
  }

  /**
   * Maps a failure of the SDK to the port's error.
   * @param error What the SDK threw.
   * @returns `PROVIDER_UNAVAILABLE` for a connection failure, 408, 409, 429 and 5xx; `REQUEST_REJECTED` otherwise.
   */
  static errorOf(error: unknown): AiError {
    if (error instanceof Anthropic.APIConnectionError) {
      return AiError.providerUnavailable(error.message);
    }
    if (error instanceof Anthropic.APIError) {
      const status = error.status ?? 0;
      return status >= 500 || TRANSIENT_STATUSES.has(status)
        ? AiError.providerUnavailable(`${status} ${error.message}`)
        : AiError.requestRejected(`${status} ${error.message}`);
    }
    return AiError.providerUnavailable(
      error instanceof Error ? error.message : String(error),
    );
  }
}
