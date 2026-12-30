import Anthropic from '@anthropic-ai/sdk';
import { Module, type DynamicModule, type Provider } from '@nestjs/common';
import { ConfigModule } from '@platform/config/nest';
import { IdGenerator } from '@platform/kernel';
import { Tracing } from '@platform/observability';
import { RateLimiter } from '@platform/rate-limit';
import { EmbeddingProvider } from '@platform/search';
import { AnthropicLlmBatches } from '../anthropic/anthropic-llm-batches.ts';
import { AnthropicLlmProvider } from '../anthropic/anthropic-llm-provider.ts';
import { AiConfig, type AiSettings } from '../ai.config.ts';
import { AiProviderKind } from '../ai-provider-kind.enum.ts';
import { AiInteractionLog } from '../interactions/ai-interaction-log.ts';
import { LlmBatches } from '../batches/llm-batches.ts';
import { ScriptedLlmBatches } from '../batches/scripted-llm-batches.ts';
import { VoyageEmbeddingProvider } from '../embeddings/voyage-embedding-provider.ts';
import { LlmProvider } from '../llm/llm-provider.ts';
import { ScriptedLlmProvider } from '../llm/scripted-llm-provider.ts';
import { TracedLlmProvider } from '../llm/traced-llm-provider.ts';
import { AiPrompts } from '../prompts/ai-prompts.ts';
import { RedactingLlmProvider } from '../redaction/redacting-llm-provider.ts';
import { AiToolLoop } from '../tools/ai-tool-loop.ts';
import { AiUsageRecorder } from '../usage/ai-usage-recorder.ts';
import { AiUserBudget } from '../usage/ai-user-budget.ts';
import type { FactoryProvider, Type } from '@nestjs/common';

export interface AiModuleOptions {
  /** Where each call's tokens go, such as an adapter that publishes them as metered usage for billing. */
  readonly usage: Type<AiUsageRecorder>;
  /**
   * How to build the log where each call is kept with its texts redacted, for audit and support, such as a factory of
   * `TypeOrmAiInteractionLog`; what it injects must be global. The service runs the retention job and deletes a user's
   * calls when it erases them. Without it, no call is kept.
   */
  readonly interactions?: Omit<FactoryProvider<AiInteractionLog>, 'provide'>;
  /**
   * Whether the module provides Voyage AI as the global `EmbeddingProvider`, which `SearchModule` picks up for hybrid
   * search. It then requires `VOYAGE_API_KEY`.
   */
  readonly embeddings?: boolean;
  /**
   * Whether the model sees placeholders instead of the emails, phones, card and identity numbers of the conversation
   * (`RedactingLlmProvider`). On unless a service turns it off, for example one whose prompts need the real values.
   */
  readonly redactPersonalData?: boolean;
}

/**
 * AI for a service: `AiPrompts` and `AiToolLoop` over the configured `LlmProvider` and `LlmBatches` for work nobody
 * waits for. The provider keeps personal data away from the model unless the service turns that off and traces each
 * call when observability is on. Every call's tokens go to the service's `AiUsageRecorder` and, when it has one, the
 * redacted call to its `AiInteractionLog`. With `AI_USER_TOKENS_PER_DAY`, each user's tokens are limited over the
 * service's `RateLimiter`. Optionally, Voyage AI is the global `EmbeddingProvider`.
 */
@Module({})
export class AiModule {
  /**
   * Registers the provider, the batches, the prompt runner, the tool loop and, if asked, the embeddings.
   * @param options The usage recorder, the interaction log, whether to embed with Voyage AI and whether to redact personal data.
   * @returns The module.
   */
  static forRoot(options: AiModuleOptions): DynamicModule {
    const embeddings: Provider[] =
      options.embeddings === true
        ? [
            {
              provide: EmbeddingProvider,
              useFactory: (settings: AiSettings) => AiModule.voyageOf(settings),
              inject: [AiConfig.token],
            },
          ]
        : [];
    const interactions: Provider[] =
      options.interactions === undefined
        ? []
        : [{ ...options.interactions, provide: AiInteractionLog }];
    return {
      module: AiModule,
      global: true,
      imports: [ConfigModule.forFeature(AiConfig)],
      providers: [
        { provide: AiUsageRecorder, useClass: options.usage },
        {
          provide: LlmProvider,
          useFactory: (settings: AiSettings, tracing: unknown) => {
            const base = AiModule.providerOf(settings);
            const traced =
              tracing instanceof Tracing
                ? new TracedLlmProvider(base, tracing, settings.AI_PROVIDER)
                : base;
            return options.redactPersonalData === false
              ? traced
              : new RedactingLlmProvider(traced);
          },
          inject: [AiConfig.token, { token: Tracing, optional: true }],
        },
        {
          provide: LlmBatches,
          useFactory: (
            settings: AiSettings,
            provider: LlmProvider,
            ids: IdGenerator,
          ) => {
            const client = AiModule.clientOf(settings);
            return client === null
              ? new ScriptedLlmBatches(provider, ids)
              : new AnthropicLlmBatches(client);
          },
          inject: [AiConfig.token, LlmProvider, IdGenerator],
        },
        ...interactions,
        {
          provide: AiUserBudget,
          useFactory: (
            settings: AiSettings,
            limiter: RateLimiter | undefined,
          ) => AiModule.budgetOf(settings, limiter),
          inject: [AiConfig.token, { token: RateLimiter, optional: true }],
        },
        {
          provide: AiPrompts,
          useFactory: (
            provider: LlmProvider,
            usage: AiUsageRecorder,
            log: AiInteractionLog | undefined,
            budget: AiUserBudget | null,
          ) => new AiPrompts(provider, usage, AiModule.logOf(log), budget),
          inject: [
            LlmProvider,
            AiUsageRecorder,
            { token: AiInteractionLog, optional: true },
            AiUserBudget,
          ],
        },
        {
          provide: AiToolLoop,
          useFactory: (
            provider: LlmProvider,
            usage: AiUsageRecorder,
            log: AiInteractionLog | undefined,
            budget: AiUserBudget | null,
          ) => new AiToolLoop(provider, usage, AiModule.logOf(log), budget),
          inject: [
            LlmProvider,
            AiUsageRecorder,
            { token: AiInteractionLog, optional: true },
            AiUserBudget,
          ],
        },
        ...embeddings,
      ],
      exports: [
        LlmProvider,
        LlmBatches,
        AiPrompts,
        AiToolLoop,
        ...(options.interactions === undefined ? [] : [AiInteractionLog]),
        ...(options.embeddings === true ? [EmbeddingProvider] : []),
      ],
    };
  }

  private static logOf(
    log: AiInteractionLog | undefined,
  ): AiInteractionLog | null {
    return log ?? null;
  }

  private static budgetOf(
    settings: AiSettings,
    limiter: RateLimiter | undefined,
  ): AiUserBudget | null {
    if (settings.AI_USER_TOKENS_PER_DAY === 0) {
      return null;
    }
    if (limiter === undefined) {
      throw new Error('AI_USER_TOKENS_PER_DAY needs a RateLimiter');
    }
    return new AiUserBudget(limiter, settings.AI_USER_TOKENS_PER_DAY);
  }

  private static providerOf(settings: AiSettings): LlmProvider {
    const client = AiModule.clientOf(settings);
    return client === null
      ? new ScriptedLlmProvider([ScriptedLlmProvider.text('')])
      : new AnthropicLlmProvider(client);
  }

  private static clientOf(settings: AiSettings): Anthropic | null {
    if (
      settings.AI_PROVIDER !== AiProviderKind.Anthropic ||
      settings.ANTHROPIC_API_KEY === undefined
    ) {
      return null;
    }
    return new Anthropic({
      apiKey: settings.ANTHROPIC_API_KEY.reveal(),
      timeout: settings.AI_TIMEOUT,
      maxRetries: settings.AI_MAX_RETRIES,
    });
  }

  private static voyageOf(settings: AiSettings): VoyageEmbeddingProvider {
    if (settings.VOYAGE_API_KEY === undefined) {
      throw new Error('VOYAGE_API_KEY is required when AiModule embeds');
    }
    return new VoyageEmbeddingProvider({
      baseUrl: settings.VOYAGE_BASE_URL,
      apiKey: settings.VOYAGE_API_KEY.reveal(),
      model: settings.VOYAGE_MODEL,
      dimensions: settings.VOYAGE_DIMENSIONS,
      timeoutMs: settings.VOYAGE_TIMEOUT,
    });
  }
}
