import { DurationMs } from '@platform/kernel';
import { FixedClock } from '@platform/kernel/test-utils';
import { InMemoryRateLimiter } from '@platform/rate-limit';
import { AiErrorCode } from '../errors/ai-error-code.enum.ts';
import { AiModel } from '../llm/ai-model.enum.ts';
import { LlmMessages } from '../llm/llm-messages.ts';
import { ScriptedLlmProvider } from '../llm/scripted-llm-provider.ts';
import { AiPrompts } from '../prompts/ai-prompts.ts';
import { AiToolLoop } from '../tools/ai-tool-loop.ts';
import { AiUserBudget } from '../usage/ai-user-budget.ts';
import { InMemoryAiUsage } from '../usage/in-memory-ai-usage.ts';
import { TicketSummaryPrompt } from './utils/index.ts';

const VALID = JSON.stringify({
  title: 'Card declined',
  priority: 'urgent',
  tags: [],
});
const ticket = { ticket: 'My card was declined twice' };
const alice = { tenantId: 'tenant-a', userId: 'alice' };

const setup = (tokensPerDay: number) => {
  const clock = new FixedClock();
  const provider = new ScriptedLlmProvider([ScriptedLlmProvider.text(VALID)]);
  const budget = new AiUserBudget(
    new InMemoryRateLimiter({ clock }),
    tokensPerDay,
  );
  const usage = new InMemoryAiUsage();
  return {
    clock,
    provider,
    prompts: new AiPrompts(provider, usage, null, budget),
    loop: new AiToolLoop(provider, usage, null, budget),
  };
};

describe('AiUserBudget', () => {
  it('lets the call that spends the last tokens through and refuses the next one', async () => {
    const { provider, prompts } = setup(50);

    await prompts.run(alice, new TicketSummaryPrompt(), ticket);
    await expect(
      prompts.run(alice, new TicketSummaryPrompt(), ticket),
    ).rejects.toMatchObject({
      code: AiErrorCode.UserLimitReached,
    });

    expect(provider.requests).toHaveLength(1);
  });

  it('keeps one allowance per user and tenant, and limits no call without a user', async () => {
    const { prompts } = setup(50);
    await prompts.run(alice, new TicketSummaryPrompt(), ticket);

    await expect(
      prompts.run(
        { tenantId: 'tenant-a', userId: 'bob' },
        new TicketSummaryPrompt(),
        ticket,
      ),
    ).resolves.toBeDefined();
    await expect(
      prompts.run(
        { tenantId: 'tenant-b', userId: 'alice' },
        new TicketSummaryPrompt(),
        ticket,
      ),
    ).resolves.toBeDefined();
    await expect(
      prompts.run(
        { tenantId: 'tenant-a', userId: null },
        new TicketSummaryPrompt(),
        ticket,
      ),
    ).resolves.toBeDefined();
  });

  it('frees the tokens once the day slides past and refuses the tool loop meanwhile', async () => {
    const { clock, prompts, loop } = setup(50);
    await prompts.run(alice, new TicketSummaryPrompt(), ticket);
    const conversation = {
      purpose: 'assistant',
      model: AiModel.Default,
      system: 'Answer.',
      tools: [],
      messages: [LlmMessages.user('How many tasks?')],
    };

    await expect(loop.run(alice, conversation)).rejects.toMatchObject({
      code: AiErrorCode.UserLimitReached,
      retryAfterMs: expect.any(Number),
    });

    clock.advance(2 * DurationMs.Day);
    await expect(
      prompts.run(alice, new TicketSummaryPrompt(), ticket),
    ).resolves.toBeDefined();
  });
});
