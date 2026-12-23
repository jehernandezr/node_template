import Anthropic from '@anthropic-ai/sdk';
import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { AnthropicLlmBatches } from '../anthropic/anthropic-llm-batches.ts';
import { LlmBatchOutcome } from '../batches/llm-batch-outcome.enum.ts';
import { LlmBatchStatus } from '../batches/llm-batch-status.enum.ts';
import { ScriptedLlmBatches } from '../batches/scripted-llm-batches.ts';
import { AiError } from '../errors/ai-error.ts';
import { AiErrorCode } from '../errors/ai-error-code.enum.ts';
import { AiModel } from '../llm/ai-model.enum.ts';
import { LlmMessages } from '../llm/llm-messages.ts';
import { LlmProvider } from '../llm/llm-provider.ts';
import type { LlmReply, LlmRequest } from '../llm/llm-types.ts';
import { ScriptedLlmProvider } from '../llm/scripted-llm-provider.ts';
import { JsonApiStub } from './utils/index.ts';

const item = (customId: string, text: string) => ({
  customId,
  request: {
    model: AiModel.Default,
    system: 'Classify the ticket.',
    messages: [LlmMessages.user(text)],
    maxTokens: 256,
  },
});

class FailingOnProvider extends LlmProvider {
  constructor(private readonly failing: string) {
    super();
  }

  async complete(request: LlmRequest): Promise<LlmReply> {
    const text = LlmMessages.textOf(
      request.messages[0] ?? LlmMessages.user(''),
    );
    if (text === this.failing) {
      throw AiError.providerUnavailable('overloaded');
    }
    return new ScriptedLlmProvider([
      ScriptedLlmProvider.text('billing'),
    ]).complete(request);
  }
}

describe('ScriptedLlmBatches', () => {
  it('runs every request at once and keeps a failure as an errored result', async () => {
    const batches = new ScriptedLlmBatches(
      new FailingOnProvider('second'),
      new SequentialIdGenerator(),
    );

    const batch = await batches.submit([
      item('ticket-1', 'first'),
      item('ticket-2', 'second'),
    ]);

    expect(batch).toMatchObject({
      status: LlmBatchStatus.Ended,
      succeeded: 1,
      errored: 1,
    });
    await expect(batches.find(batch.id)).resolves.toEqual(batch);
    const results = await batches.results(batch.id);
    expect(results.map((result) => [result.customId, result.outcome])).toEqual([
      ['ticket-1', LlmBatchOutcome.Succeeded],
      ['ticket-2', LlmBatchOutcome.Errored],
    ]);
    expect(
      LlmMessages.textOf(results[0]?.reply?.message ?? LlmMessages.user('')),
    ).toBe('billing');
  });

  it('refuses an empty batch, a repeated id and an unknown batch', async () => {
    const batches = new ScriptedLlmBatches(
      new ScriptedLlmProvider([ScriptedLlmProvider.text('x')]),
      new SequentialIdGenerator(),
    );
    const rejected = { code: AiErrorCode.RequestRejected };

    await expect(batches.submit([])).rejects.toMatchObject(rejected);
    await expect(
      batches.submit([item('a', 'one'), item('a', 'two')]),
    ).rejects.toMatchObject(rejected);
    await expect(batches.results('missing')).rejects.toMatchObject(rejected);
  });
});

describe('AnthropicLlmBatches', () => {
  const batchBody = (status: string, extra = {}) => ({
    id: 'msgbatch_1',
    type: 'message_batch',
    processing_status: status,
    request_counts: {
      processing: status === 'ended' ? 0 : 2,
      succeeded: status === 'ended' ? 1 : 0,
      errored: status === 'ended' ? 1 : 0,
      canceled: 0,
      expired: 0,
    },
    created_at: '2025-01-01T00:00:00Z',
    expires_at: '2025-01-02T00:00:00Z',
    ended_at: null,
    archived_at: null,
    cancel_initiated_at: null,
    results_url: null,
    ...extra,
  });
  const batchesOver = (stub: JsonApiStub) =>
    new AnthropicLlmBatches(
      new Anthropic({ apiKey: 'unused', fetch: stub.fetch, maxRetries: 0 }),
    );

  it('sends each request without the server fallback and reads the batch', async () => {
    const stub = new JsonApiStub().on('POST /v1/messages/batches', {
      status: 200,
      body: batchBody('in_progress'),
    });

    const batch = await batchesOver(stub).submit([
      item('ticket-1', 'first'),
      item('ticket-2', 'second'),
    ]);

    expect(batch).toEqual({
      id: 'msgbatch_1',
      status: LlmBatchStatus.InProgress,
      processing: 2,
      succeeded: 0,
      errored: 0,
      canceled: 0,
      expired: 0,
    });
    const body = stub.lastBody() as {
      requests: { custom_id: string; params: Record<string, unknown> }[];
    };
    expect(body.requests.map((request) => request.custom_id)).toEqual([
      'ticket-1',
      'ticket-2',
    ]);
    expect(body.requests[0]?.params).toMatchObject({
      model: AiModel.Default,
      max_tokens: 256,
    });
    expect(body.requests[0]?.params).not.toHaveProperty('fallbacks');
    expect(body.requests[0]?.params).not.toHaveProperty('betas');
  });

  it('reads the results of an ended batch from its JSON lines', async () => {
    const stub = new JsonApiStub()
      .on('GET /v1/messages/batches/msgbatch_1', {
        status: 200,
        body: batchBody('ended', {
          results_url:
            'https://api.anthropic.com/v1/messages/batches/msgbatch_1/results',
        }),
      })
      .on('GET /v1/messages/batches/msgbatch_1/results', {
        status: 200,
        body: null,
        lines: [
          {
            custom_id: 'ticket-1',
            result: {
              type: 'succeeded',
              message: {
                id: 'msg_1',
                type: 'message',
                role: 'assistant',
                model: AiModel.Default,
                content: [{ type: 'text', text: 'billing' }],
                stop_reason: 'end_turn',
                stop_details: null,
                usage: { input_tokens: 10, output_tokens: 2 },
              },
            },
          },
          {
            custom_id: 'ticket-2',
            result: {
              type: 'errored',
              error: {
                type: 'error',
                request_id: null,
                error: { type: 'invalid_request_error', message: 'too long' },
              },
            },
          },
          { custom_id: 'ticket-3', result: { type: 'expired' } },
        ],
      });

    const results = await batchesOver(stub).results('msgbatch_1');

    expect(results).toEqual([
      expect.objectContaining({
        customId: 'ticket-1',
        outcome: LlmBatchOutcome.Succeeded,
        error: null,
      }),
      {
        customId: 'ticket-2',
        outcome: LlmBatchOutcome.Errored,
        reply: null,
        error: 'invalid_request_error: too long',
      },
      {
        customId: 'ticket-3',
        outcome: LlmBatchOutcome.Expired,
        reply: null,
        error: null,
      },
    ]);
    expect(
      LlmMessages.textOf(results[0]?.reply?.message ?? LlmMessages.user('')),
    ).toBe('billing');
  });

  it('refuses the results of a batch in progress', async () => {
    const stub = new JsonApiStub().on('GET /v1/messages/batches/msgbatch_1', {
      status: 200,
      body: batchBody('in_progress'),
    });

    await expect(batchesOver(stub).results('msgbatch_1')).rejects.toMatchObject(
      {
        code: AiErrorCode.RequestRejected,
      },
    );
  });

  it('cancels a batch', async () => {
    const stub = new JsonApiStub().on(
      'POST /v1/messages/batches/msgbatch_1/cancel',
      {
        status: 200,
        body: batchBody('canceling'),
      },
    );

    await expect(batchesOver(stub).cancel('msgbatch_1')).resolves.toMatchObject(
      {
        status: LlmBatchStatus.Canceling,
      },
    );
  });
});
