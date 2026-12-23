import { DurationMs } from '@platform/kernel';
import { FixedClock } from '@platform/kernel/test-utils';
import { AiInteractionRetentionJob } from '../interactions/ai-interaction-retention-job.ts';
import { InMemoryAiInteractionLog } from '../interactions/in-memory-ai-interaction-log.ts';
import { AiModel } from '../llm/ai-model.enum.ts';
import { LlmMessages } from '../llm/llm-messages.ts';
import { LlmStopReason } from '../llm/llm-stop-reason.enum.ts';
import { ScriptedLlmProvider } from '../llm/scripted-llm-provider.ts';
import { AiPrompts } from '../prompts/ai-prompts.ts';
import { AiToolLoop } from '../tools/ai-tool-loop.ts';
import { InMemoryAiUsage } from '../usage/in-memory-ai-usage.ts';
import { OrderLookupTool, TicketSummaryPrompt } from './utils/index.ts';

const ANA = { tenantId: 'tenant-a', userId: 'user-1' };
const BETO = { tenantId: 'tenant-b', userId: 'user-2' };
const SUMMARY = JSON.stringify({
  title: 'Card declined',
  priority: 'urgent',
  tags: ['payments'],
});

describe('AI interaction log', () => {
  it('keeps each prompt call with the personal data of its texts replaced', async () => {
    const log = new InMemoryAiInteractionLog(new FixedClock());
    const prompts = new AiPrompts(
      new ScriptedLlmProvider([ScriptedLlmProvider.text(SUMMARY)]),
      new InMemoryAiUsage(),
      log,
    );

    await prompts.run(ANA, new TicketSummaryPrompt(), {
      ticket: 'Write to ana@example.com, my card was declined',
    });

    expect(log.interactions).toEqual([
      {
        tenantId: 'tenant-a',
        userId: 'user-1',
        purpose: 'support.summarize_ticket@2',
        model: AiModel.Default,
        input: '<ticket>Write to [EMAIL_1], my card was declined</ticket>',
        output: SUMMARY,
        toolCalls: [],
        stopReason: LlmStopReason.EndTurn,
        usage: expect.any(Object),
      },
    ]);
  });

  it('keeps each turn of a tool loop with the tools the model asked for', async () => {
    const log = new InMemoryAiInteractionLog(new FixedClock());
    const loop = new AiToolLoop(
      new ScriptedLlmProvider([
        ScriptedLlmProvider.toolCall('call-1', 'find_order', { orderId: '42' }),
        ScriptedLlmProvider.text('Order 42 has shipped.'),
      ]),
      new InMemoryAiUsage(),
      log,
    );

    await loop.run(ANA, {
      purpose: 'support.assistant',
      model: AiModel.Default,
      system: 'You help with orders.',
      tools: [new OrderLookupTool()],
      messages: [LlmMessages.user('Where is order 42?')],
    });

    expect(
      log.interactions.map(({ input, output, toolCalls, stopReason }) => ({
        input,
        output,
        toolCalls,
        stopReason,
      })),
    ).toEqual([
      {
        input: 'Where is order 42?',
        output: '',
        toolCalls: ['find_order'],
        stopReason: LlmStopReason.ToolUse,
      },
      {
        input: '',
        output: 'Order 42 has shipped.',
        toolCalls: [],
        stopReason: LlmStopReason.EndTurn,
      },
    ]);
  });

  it('forgets the calls of an erased user and those older than the retention', async () => {
    const clock = new FixedClock();
    const log = new InMemoryAiInteractionLog(clock);
    const prompts = new AiPrompts(
      new ScriptedLlmProvider([
        ScriptedLlmProvider.text(SUMMARY),
        ScriptedLlmProvider.text(SUMMARY),
        ScriptedLlmProvider.text(SUMMARY),
      ]),
      new InMemoryAiUsage(),
      log,
    );
    const ticket = { ticket: 'Card declined' };
    await prompts.run(ANA, new TicketSummaryPrompt(), ticket);
    clock.advance(DurationMs.Day);
    await prompts.run(BETO, new TicketSummaryPrompt(), ticket);
    await prompts.run(ANA, new TicketSummaryPrompt(), ticket);

    await expect(log.purgeCompleted(clock.now())).resolves.toBe(1);
    await expect(log.forgetUser('user-1')).resolves.toBe(1);

    expect(log.interactions.map((entry) => entry.userId)).toEqual(['user-2']);
  });

  it('runs the retention every hour, deleting what is older than 90 days by default', async () => {
    const clock = new FixedClock();
    const log = new InMemoryAiInteractionLog(clock);
    const prompts = new AiPrompts(
      new ScriptedLlmProvider([
        ScriptedLlmProvider.text(SUMMARY),
        ScriptedLlmProvider.text(SUMMARY),
      ]),
      new InMemoryAiUsage(),
      log,
    );
    const job = new AiInteractionRetentionJob(log, clock);
    await prompts.run(ANA, new TicketSummaryPrompt(), { ticket: 'old' });
    clock.advance(90 * DurationMs.Day + DurationMs.Hour);
    await prompts.run(BETO, new TicketSummaryPrompt(), { ticket: 'new' });

    await job.run();

    expect(log.interactions.map((entry) => entry.userId)).toEqual(['user-2']);
    expect(job.exclusive).toBe(true);
  });
});
