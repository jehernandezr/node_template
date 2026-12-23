import { AiErrorCode } from '../errors/ai-error-code.enum.ts';
import { AiEffort } from '../llm/ai-effort.enum.ts';
import { AiModel } from '../llm/ai-model.enum.ts';
import { LlmStopReason } from '../llm/llm-stop-reason.enum.ts';
import { ScriptedLlmProvider } from '../llm/scripted-llm-provider.ts';
import { AiPrompts } from '../prompts/ai-prompts.ts';
import { InMemoryAiUsage } from '../usage/in-memory-ai-usage.ts';
import { TicketSummaryPrompt } from './utils/index.ts';

const context = { tenantId: 'tenant-a', userId: 'user-1' };
const VALID = JSON.stringify({
  title: 'Card declined',
  priority: 'urgent',
  tags: ['payments'],
});

const setup = (...turns: string[]) => {
  const provider = new ScriptedLlmProvider(
    turns.map((text) => ScriptedLlmProvider.text(text)),
  );
  const usage = new InMemoryAiUsage();
  return { provider, usage, prompts: new AiPrompts(provider, usage) };
};

describe('AiPrompts', () => {
  it('returns the validated output and charges the tokens to the tenant', async () => {
    const { provider, usage, prompts } = setup(VALID);

    await expect(
      prompts.run(context, new TicketSummaryPrompt(), {
        ticket: 'My card was declined twice',
      }),
    ).resolves.toEqual({
      title: 'Card declined',
      priority: 'urgent',
      tags: ['payments'],
    });

    expect(provider.requests[0]).toMatchObject({
      model: AiModel.Default,
      effort: AiEffort.Low,
      system: new TicketSummaryPrompt().system(),
      outputSchema: expect.objectContaining({ type: 'object' }),
    });
    expect(usage.entries).toEqual([
      expect.objectContaining({
        tenantId: 'tenant-a',
        userId: 'user-1',
        purpose: 'support.summarize_ticket@2',
        model: AiModel.Default,
      }),
    ]);
    expect(usage.tokensOf('tenant-a')).toBeGreaterThan(0);
  });

  it('refuses an answer that is not JSON or breaks the schema', async () => {
    const notJson = setup('not json');
    const wrongShape = setup(JSON.stringify({ title: 'x', priority: 'high' }));

    await expect(
      notJson.prompts.run(context, new TicketSummaryPrompt(), { ticket: 't' }),
    ).rejects.toMatchObject({ code: AiErrorCode.InvalidOutput });
    await expect(
      wrongShape.prompts.run(context, new TicketSummaryPrompt(), {
        ticket: 't',
      }),
    ).rejects.toMatchObject({
      code: AiErrorCode.InvalidOutput,
      retryable: false,
    });
  });

  it('reports a refusal with its category and still charges the call', async () => {
    const provider = new ScriptedLlmProvider([
      ScriptedLlmProvider.refusal('cyber'),
    ]);
    const usage = new InMemoryAiUsage();

    await expect(
      new AiPrompts(provider, usage).run(context, new TicketSummaryPrompt(), {
        ticket: 't',
      }),
    ).rejects.toMatchObject({
      code: AiErrorCode.Refused,
      message: expect.stringContaining('cyber'),
    });
    expect(usage.entries).toHaveLength(1);
  });

  it('refuses an answer cut by the token limit', async () => {
    const provider = new ScriptedLlmProvider([
      {
        ...ScriptedLlmProvider.text('{"title"'),
        stopReason: LlmStopReason.MaxTokens,
      },
    ]);

    await expect(
      new AiPrompts(provider, new InMemoryAiUsage()).run(
        context,
        new TicketSummaryPrompt(),
        { ticket: 't' },
      ),
    ).rejects.toMatchObject({ code: AiErrorCode.InvalidOutput });
  });
});
