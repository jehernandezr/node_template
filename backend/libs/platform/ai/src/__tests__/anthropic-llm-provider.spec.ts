import Anthropic from '@anthropic-ai/sdk';
import { AnthropicLlmProvider } from '../anthropic/anthropic-llm-provider.ts';
import { AiErrorCode } from '../errors/ai-error-code.enum.ts';
import { AiEffort } from '../llm/ai-effort.enum.ts';
import { AiModel } from '../llm/ai-model.enum.ts';
import { LlmBlockType } from '../llm/llm-block-type.enum.ts';
import { LlmMessages } from '../llm/llm-messages.ts';
import { LlmStopReason } from '../llm/llm-stop-reason.enum.ts';
import type { LlmRequest } from '../llm/llm-types.ts';
import { JsonApiStub } from './utils/index.ts';

const ROUTE = 'POST /v1/messages';
const usage = {
  input_tokens: 120,
  output_tokens: 30,
  cache_read_input_tokens: 100,
  cache_creation_input_tokens: 0,
};
const messageOf = (content: unknown[], stopReason: string, extra = {}) => ({
  status: 200,
  body: {
    id: 'msg_1',
    type: 'message',
    role: 'assistant',
    model: AiModel.Default,
    content,
    stop_reason: stopReason,
    stop_details: null,
    usage,
    ...extra,
  },
});

const providerOver = (stub: JsonApiStub) =>
  new AnthropicLlmProvider(
    new Anthropic({ apiKey: 'unused', fetch: stub.fetch, maxRetries: 0 }),
  );

const request = (overrides: Partial<LlmRequest> = {}): LlmRequest => ({
  model: AiModel.Default,
  system: 'You summarize tickets.',
  messages: [LlmMessages.user('Summarize this ticket')],
  maxTokens: 1024,
  ...overrides,
});

describe('AnthropicLlmProvider', () => {
  it('caches the system prompt, constrains the answer to the schema and asks for the server fallback', async () => {
    const stub = new JsonApiStub().on(
      ROUTE,
      messageOf([{ type: 'text', text: '{"title":"x"}' }], 'end_turn'),
    );

    const reply = await providerOver(stub).complete(
      request({
        effort: AiEffort.Low,
        outputSchema: {
          type: 'object',
          properties: { title: { type: 'string' } },
          required: ['title'],
        },
      }),
    );

    expect(stub.lastBody()).toMatchObject({
      model: AiModel.Default,
      max_tokens: 1024,
      system: [
        {
          type: 'text',
          text: 'You summarize tickets.',
          cache_control: { type: 'ephemeral' },
        },
      ],
      output_config: {
        effort: 'low',
        format: {
          type: 'json_schema',
          schema: expect.objectContaining({ additionalProperties: false }),
        },
      },
      fallbacks: 'default',
    });
    expect(stub.requests[0]?.headers['anthropic-beta']).toContain(
      'server-side-fallback-2026-07-01',
    );
    expect(reply).toMatchObject({
      stopReason: LlmStopReason.EndTurn,
      usage: {
        inputTokens: 120,
        outputTokens: 30,
        cacheReadTokens: 100,
        cacheWriteTokens: 0,
      },
      refusalCategory: null,
    });
    expect(LlmMessages.textOf(reply.message)).toBe('{"title":"x"}');
  });

  it('does not ask for a fallback on the fast model', async () => {
    const stub = new JsonApiStub().on(
      ROUTE,
      messageOf([{ type: 'text', text: 'ok' }], 'end_turn'),
    );

    await providerOver(stub).complete(request({ model: AiModel.Fast }));

    expect(stub.lastBody()).not.toHaveProperty('fallbacks');
    expect(stub.requests[0]?.headers['anthropic-beta']).toBeUndefined();
  });

  it('maps tool calls and sends the model content back as it came', async () => {
    const thinking = { type: 'thinking', thinking: '', signature: 'sig' };
    const toolUse = {
      type: 'tool_use',
      id: 'toolu_1',
      name: 'find_order',
      input: { orderId: '42' },
    };
    const stub = new JsonApiStub()
      .on(ROUTE, messageOf([thinking, toolUse], 'tool_use'))
      .on(ROUTE, messageOf([{ type: 'text', text: 'Shipped.' }], 'end_turn'));
    const provider = providerOver(stub);
    const tools = [
      {
        name: 'find_order',
        description: 'Finds an order.',
        inputSchema: {
          type: 'object',
          properties: { orderId: { type: 'string' } },
          required: ['orderId'],
        },
      },
    ];

    const first = await provider.complete(request({ tools }));
    await provider.complete(
      request({
        tools,
        messages: [
          ...request().messages,
          first.message,
          LlmMessages.toolResults([
            {
              type: LlmBlockType.ToolResult,
              callId: 'toolu_1',
              content: 'shipped',
              isError: false,
            },
          ]),
        ],
      }),
    );

    expect(first.stopReason).toBe(LlmStopReason.ToolUse);
    expect(LlmMessages.toolCallsOf(first.message)).toEqual([
      {
        type: LlmBlockType.ToolCall,
        id: 'toolu_1',
        name: 'find_order',
        input: { orderId: '42' },
      },
    ]);
    expect(stub.requests[0]?.body).toMatchObject({
      tools: [
        {
          name: 'find_order',
          strict: true,
          input_schema: expect.objectContaining({
            additionalProperties: false,
          }),
        },
      ],
    });
    expect(stub.lastBody()).toMatchObject({
      messages: [
        { role: 'user' },
        { role: 'assistant', content: [thinking, toolUse] },
        {
          role: 'user',
          content: [
            {
              type: 'tool_result',
              tool_use_id: 'toolu_1',
              content: 'shipped',
              is_error: false,
            },
          ],
        },
      ],
    });
  });

  it('returns a refusal with its category instead of throwing', async () => {
    const stub = new JsonApiStub().on(
      ROUTE,
      messageOf([], 'refusal', {
        stop_details: { type: 'refusal', category: 'cyber', explanation: '' },
      }),
    );

    await expect(providerOver(stub).complete(request())).resolves.toMatchObject(
      { stopReason: LlmStopReason.Refusal, refusalCategory: 'cyber' },
    );
  });

  it('marks a rate limit retryable and a bad request permanent', async () => {
    const limited = new JsonApiStub().on(ROUTE, {
      status: 429,
      body: {
        type: 'error',
        error: { type: 'rate_limit_error', message: 'slow down' },
      },
    });
    const invalid = new JsonApiStub().on(ROUTE, {
      status: 400,
      body: {
        type: 'error',
        error: { type: 'invalid_request_error', message: 'bad' },
      },
    });

    await expect(
      providerOver(limited).complete(request()),
    ).rejects.toMatchObject({
      code: AiErrorCode.ProviderUnavailable,
      retryable: true,
    });
    await expect(
      providerOver(invalid).complete(request()),
    ).rejects.toMatchObject({
      code: AiErrorCode.RequestRejected,
      retryable: false,
    });
  });

  it('streams the text deltas and returns the final message', async () => {
    const stub = new JsonApiStub().on(ROUTE, {
      status: 200,
      body: null,
      events: [
        {
          event: 'message_start',
          data: {
            type: 'message_start',
            message: {
              ...messageOf([], 'end_turn').body,
              stop_reason: null,
              usage: { ...usage, output_tokens: 1 },
            },
          },
        },
        {
          event: 'content_block_start',
          data: {
            type: 'content_block_start',
            index: 0,
            content_block: { type: 'text', text: '' },
          },
        },
        ...['The ticket ', 'is about ', 'a refund.'].map((text) => ({
          event: 'content_block_delta',
          data: {
            type: 'content_block_delta',
            index: 0,
            delta: { type: 'text_delta', text },
          },
        })),
        {
          event: 'content_block_stop',
          data: { type: 'content_block_stop', index: 0 },
        },
        {
          event: 'message_delta',
          data: {
            type: 'message_delta',
            delta: { stop_reason: 'end_turn', stop_details: null },
            usage: { output_tokens: 30 },
          },
        },
        { event: 'message_stop', data: { type: 'message_stop' } },
      ],
    });
    const deltas: string[] = [];

    const reply = await providerOver(stub).stream(request(), (delta) =>
      deltas.push(delta),
    );

    expect(deltas).toEqual(['The ticket ', 'is about ', 'a refund.']);
    expect(LlmMessages.textOf(reply.message)).toBe(
      'The ticket is about a refund.',
    );
    expect(reply.stopReason).toBe(LlmStopReason.EndTurn);
    expect(reply.usage.outputTokens).toBe(30);
    expect(stub.lastBody()).toMatchObject({ stream: true });
  });

  it('turns a failed stream into a provider error', async () => {
    const stub = new JsonApiStub().on(ROUTE, {
      status: 529,
      body: {
        type: 'error',
        error: { type: 'overloaded_error', message: 'busy' },
      },
    });

    await expect(
      providerOver(stub).stream(request(), () => undefined),
    ).rejects.toMatchObject({ code: AiErrorCode.ProviderUnavailable });
  });
});
