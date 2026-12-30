import { Test } from '@nestjs/testing';
import { ConfigModule } from '@platform/config/nest';
import { Clock } from '@platform/kernel';
import { InMemoryRateLimiter, RateLimiter } from '@platform/rate-limit';
import { KernelModule } from '@platform/kernel/nest';
import {
  EmbeddingProvider,
  SearchIndexFactory,
  SearchMode,
} from '@platform/search';
import { SearchModule } from '@platform/search/nest';
import { AnthropicLlmBatches } from '../../anthropic/anthropic-llm-batches.ts';
import { AnthropicLlmProvider } from '../../anthropic/anthropic-llm-provider.ts';
import { LlmBatches } from '../../batches/llm-batches.ts';
import { ScriptedLlmBatches } from '../../batches/scripted-llm-batches.ts';
import { AiProviderKind } from '../../ai-provider-kind.enum.ts';
import { AiErrorCode } from '../../errors/ai-error-code.enum.ts';
import { VoyageEmbeddingProvider } from '../../embeddings/voyage-embedding-provider.ts';
import { AiInteractionLog } from '../../interactions/ai-interaction-log.ts';
import { InMemoryAiInteractionLog } from '../../interactions/in-memory-ai-interaction-log.ts';
import { LlmProvider } from '../../llm/llm-provider.ts';
import { AiPrompts } from '../../prompts/ai-prompts.ts';
import { RedactingLlmProvider } from '../../redaction/redacting-llm-provider.ts';
import { AiUserBudget } from '../../usage/ai-user-budget.ts';
import { InMemoryAiUsage } from '../../usage/in-memory-ai-usage.ts';
import { TicketSummaryPrompt } from '../../__tests__/utils/index.ts';
import { AiModule } from '../ai.module.ts';

const KEY = 'k'.repeat(8);

describe('AiModule', () => {
  it('runs on the scripted provider without a key and redacts personal data', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        KernelModule,
        ConfigModule.forRoot({ env: {} }),
        AiModule.forRoot({ usage: InMemoryAiUsage }),
      ],
    }).compile();

    expect(moduleRef.get(LlmProvider)).toBeInstanceOf(RedactingLlmProvider);
    expect(moduleRef.get(LlmBatches)).toBeInstanceOf(ScriptedLlmBatches);
    expect(moduleRef.get(AiPrompts)).toBeInstanceOf(AiPrompts);
    await moduleRef.close();
  });

  it('keeps the calls in the interaction log the service builds', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        KernelModule,
        ConfigModule.forRoot({ env: {} }),
        AiModule.forRoot({
          usage: InMemoryAiUsage,
          interactions: {
            useFactory: (clock: Clock) => new InMemoryAiInteractionLog(clock),
            inject: [Clock],
          },
        }),
      ],
    }).compile();
    const log = moduleRef.get(AiInteractionLog);

    await expect(
      moduleRef
        .get(AiPrompts)
        .run(
          { tenantId: 'tenant-a', userId: null },
          new TicketSummaryPrompt(),
          {
            ticket: 'Card declined',
          },
        ),
    ).rejects.toMatchObject({ code: AiErrorCode.InvalidOutput });

    expect(log).toBeInstanceOf(InMemoryAiInteractionLog);
    expect(
      log instanceof InMemoryAiInteractionLog ? log.interactions : [],
    ).toHaveLength(1);
    await moduleRef.close();
  });

  it('uses the Claude API and gives search the Voyage embeddings when configured', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        KernelModule,
        ConfigModule.forRoot({
          env: {
            AI_PROVIDER: AiProviderKind.Anthropic,
            ANTHROPIC_API_KEY: KEY,
            VOYAGE_API_KEY: KEY,
            SEARCH_MODE: SearchMode.Hybrid,
          },
        }),
        AiModule.forRoot({
          usage: InMemoryAiUsage,
          embeddings: true,
          redactPersonalData: false,
        }),
        SearchModule.forRoot(),
      ],
    }).compile();

    expect(moduleRef.get(LlmProvider)).toBeInstanceOf(AnthropicLlmProvider);
    expect(moduleRef.get(LlmBatches)).toBeInstanceOf(AnthropicLlmBatches);
    expect(moduleRef.get(EmbeddingProvider)).toBeInstanceOf(
      VoyageEmbeddingProvider,
    );
    expect(moduleRef.get(SearchIndexFactory)).toBeDefined();
    await moduleRef.close();
  });

  it('does not start on Anthropic without its key', async () => {
    await expect(
      Test.createTestingModule({
        imports: [
          KernelModule,
          ConfigModule.forRoot({
            env: { AI_PROVIDER: AiProviderKind.Anthropic },
          }),
          AiModule.forRoot({ usage: InMemoryAiUsage }),
        ],
      }).compile(),
    ).rejects.toThrow(/ANTHROPIC_API_KEY/);
  });

  it('limits each user over the service limiter when AI_USER_TOKENS_PER_DAY is set', async () => {
    const env = { AI_USER_TOKENS_PER_DAY: '1000' };
    await expect(
      Test.createTestingModule({
        imports: [
          KernelModule,
          ConfigModule.forRoot({ env }),
          AiModule.forRoot({ usage: InMemoryAiUsage }),
        ],
      }).compile(),
    ).rejects.toThrow(/needs a RateLimiter/);

    class LimiterModule {}
    const moduleRef = await Test.createTestingModule({
      imports: [
        KernelModule,
        ConfigModule.forRoot({ env }),
        {
          module: LimiterModule,
          global: true,
          providers: [
            {
              provide: RateLimiter,
              useFactory: (clock: Clock) => new InMemoryRateLimiter({ clock }),
              inject: [Clock],
            },
          ],
          exports: [RateLimiter],
        },
        AiModule.forRoot({ usage: InMemoryAiUsage }),
      ],
    }).compile();
    expect(moduleRef.get(AiUserBudget)).toBeInstanceOf(AiUserBudget);
    await moduleRef.close();
  });
});
