import { AiErrorCode } from '../errors/ai-error-code.enum.ts';
import { AiModel } from '../llm/ai-model.enum.ts';
import { LlmBlockType } from '../llm/llm-block-type.enum.ts';
import { LlmMessages } from '../llm/llm-messages.ts';
import { LlmRole } from '../llm/llm-role.enum.ts';
import { LlmStopReason } from '../llm/llm-stop-reason.enum.ts';
import {
  ScriptedLlmProvider,
  type ScriptedTurn,
} from '../llm/scripted-llm-provider.ts';
import type { AiConversation } from '../tools/ai-conversation.ts';
import { AiToolLoop } from '../tools/ai-tool-loop.ts';
import { InMemoryAiUsage } from '../usage/in-memory-ai-usage.ts';
import { CancelOrderTool, OrderLookupTool } from './utils/index.ts';

const context = { tenantId: 'tenant-a', userId: 'user-1' };

const setup = (turns: readonly ScriptedTurn[]) => {
  const provider = new ScriptedLlmProvider(turns);
  const usage = new InMemoryAiUsage();
  const lookup = new OrderLookupTool();
  const cancel = new CancelOrderTool();
  const conversation: AiConversation = {
    purpose: 'support.assistant',
    model: AiModel.Default,
    system: 'You help with orders.',
    tools: [lookup, cancel],
    messages: [LlmMessages.user('Where is order 42?')],
  };
  return {
    provider,
    usage,
    lookup,
    cancel,
    conversation,
    loop: new AiToolLoop(provider, usage),
  };
};

const lastResults = (provider: ScriptedLlmProvider) =>
  provider.requests.at(-1)?.messages.at(-1)?.content;

describe('AiToolLoop', () => {
  it('runs the tool the model asks for with the tenant and returns its answer', async () => {
    const { provider, usage, lookup, conversation, loop } = setup([
      ScriptedLlmProvider.toolCall('call-1', 'find_order', { orderId: '42' }),
      ScriptedLlmProvider.text('Order 42 has shipped.'),
    ]);

    const outcome = await loop.run(context, conversation);

    expect(outcome.answer).toBe('Order 42 has shipped.');
    expect(lookup.seen).toEqual([{ tenantId: 'tenant-a', orderId: '42' }]);
    expect(provider.requests[0]?.tools?.map((tool) => tool.name)).toEqual([
      'find_order',
      'cancel_order',
    ]);
    expect(lastResults(provider)).toEqual([
      {
        type: LlmBlockType.ToolResult,
        callId: 'call-1',
        content: JSON.stringify({ orderId: '42', status: 'shipped' }),
        isError: false,
      },
    ]);
    expect(outcome.messages.map((message) => message.role)).toEqual([
      LlmRole.User,
      LlmRole.Assistant,
      LlmRole.User,
      LlmRole.Assistant,
    ]);
    expect(usage.entries).toHaveLength(2);
  });

  it('streams the text of each turn to the client when asked', async () => {
    const { conversation, loop } = setup([
      ScriptedLlmProvider.toolCall('call-1', 'find_order', { orderId: '42' }),
      ScriptedLlmProvider.text('Order 42 has shipped.'),
    ]);
    const deltas: string[] = [];

    const outcome = await loop.run(context, conversation, (delta) =>
      deltas.push(delta),
    );

    expect(deltas).toEqual(['Order 42 has shipped.']);
    expect(outcome.answer).toBe('Order 42 has shipped.');
  });

  it('sends a bad input, an unknown tool or a failure back as an error result', async () => {
    const { provider, loop, conversation } = setup([
      {
        content: [
          {
            type: LlmBlockType.ToolCall,
            id: 'call-1',
            name: 'find_order',
            input: { order: 42 },
          },
          {
            type: LlmBlockType.ToolCall,
            id: 'call-2',
            name: 'delete_everything',
            input: {},
          },
          {
            type: LlmBlockType.ToolCall,
            id: 'call-3',
            name: 'find_order',
            input: { orderId: 'missing' },
          },
        ],
        stopReason: LlmStopReason.ToolUse,
      },
      ScriptedLlmProvider.text('I could not find it.'),
    ]);

    await loop.run(context, conversation);

    expect(lastResults(provider)).toEqual([
      expect.objectContaining({ callId: 'call-1', isError: true }),
      expect.objectContaining({
        callId: 'call-2',
        content: 'Unknown tool delete_everything.',
        isError: true,
      }),
      expect.objectContaining({
        callId: 'call-3',
        content: 'order not found',
        isError: true,
      }),
    ]);
  });

  it('stops before a tool that changes data and runs it once the user approves', async () => {
    const { cancel, loop, conversation } = setup([
      ScriptedLlmProvider.toolCall('call-1', 'cancel_order', { orderId: '42' }),
      ScriptedLlmProvider.text('Order 42 is cancelled.'),
    ]);

    const waiting = await loop.run(context, conversation);
    expect(waiting.pending).toMatchObject({ name: 'cancel_order' });
    expect(cancel.cancelled).toEqual([]);

    const done = await loop.confirm(
      context,
      { ...conversation, messages: waiting.messages },
      true,
    );

    expect(done.answer).toBe('Order 42 is cancelled.');
    expect(cancel.cancelled).toEqual(['42']);
  });

  it('tells the model the user declined and does not run the tool', async () => {
    const { provider, cancel, loop, conversation } = setup([
      ScriptedLlmProvider.toolCall('call-1', 'cancel_order', { orderId: '42' }),
      ScriptedLlmProvider.text('Understood, nothing was cancelled.'),
    ]);

    const waiting = await loop.run(context, conversation);
    await loop.confirm(
      context,
      { ...conversation, messages: waiting.messages },
      false,
    );

    expect(cancel.cancelled).toEqual([]);
    expect(lastResults(provider)).toEqual([
      expect.objectContaining({
        content: AiToolLoop.DECLINED,
        isError: true,
      }),
    ]);
  });

  it('gives up after the turn limit', async () => {
    const { loop, conversation } = setup([
      ScriptedLlmProvider.toolCall('call-1', 'find_order', { orderId: '42' }),
    ]);

    await expect(
      loop.run(context, { ...conversation, maxTurns: 3 }),
    ).rejects.toMatchObject({ code: AiErrorCode.TurnLimit });
  });
});
