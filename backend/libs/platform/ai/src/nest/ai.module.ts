import Anthropic from '@anthropic-ai/sdk';
import { Module, type DynamicModule, type Provider } from '@nestjs/common';
import { ConfigModule } from '@platform/config/nest';
import { IdGenerator } from '@platform/kernel';
import { Tracing } from '@platform/observability';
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
import type { AiModuleOptions } from './ai-module-options.ts';

/**
 * AI for a service: `AiPrompts` and `AiToolLoop` over the configured `LlmProvider` and `LlmBatches` for work nobody
 * waits for. The provider keeps personal data away from the model unless the service turns that off and traces each
 * call when observability is on. Every call's tokens go to the service's `AiUsageRecorder` and, when it has one, the
 * redacted call to its `AiInteractionLog`. Optionally, Voyage AI is the global `EmbeddingProvider`.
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
          provide: AiPrompts,
          useFactory: (
            provider: LlmProvider,
            usage: AiUsageRecorder,
            log: AiInteractionLog | undefined,
          ) => new AiPrompts(provider, usage, AiModule.logOf(log)),
          inject: [
            LlmProvider,
            AiUsageRecorder,
            { token: AiInteractionLog, optional: true },
          ],
        },
        {
          provide: AiToolLoop,
          useFactory: (
            provider: LlmProvider,
            usage: AiUsageRecorder,
            log: AiInteractionLog | undefined,
          ) => new AiToolLoop(provider, usage, AiModule.logOf(log)),
          inject: [
            LlmProvider,
            AiUsageRecorder,
            { token: AiInteractionLog, optional: true },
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
