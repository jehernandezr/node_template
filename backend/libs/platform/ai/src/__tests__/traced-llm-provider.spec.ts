import { context, SpanKind, SpanStatusCode } from '@opentelemetry/api';
import {
  InMemorySpanExporter,
  SimpleSpanProcessor,
  StackContextManager,
  TracerProvider,
} from '@opentelemetry/sdk-trace';
import { Redactor, Tracing } from '@platform/observability';
import { AiError } from '../errors/ai-error.ts';
import { AiErrorCode } from '../errors/ai-error-code.enum.ts';
import { AiModel } from '../llm/ai-model.enum.ts';
import { LlmMessages } from '../llm/llm-messages.ts';
import { LlmProvider } from '../llm/llm-provider.ts';
import type { LlmReply } from '../llm/llm-types.ts';
import { ScriptedLlmProvider } from '../llm/scripted-llm-provider.ts';
import { TracedLlmProvider } from '../llm/traced-llm-provider.ts';

class UnavailableProvider extends LlmProvider {
  async complete(): Promise<LlmReply> {
    throw AiError.providerUnavailable('overloaded');
  }
}

describe('TracedLlmProvider', () => {
  const exporter = new InMemorySpanExporter();
  const provider = new TracerProvider({
    spanProcessors: [new SimpleSpanProcessor({ exporter })],
  });
  const tracing = new Tracing(new Redactor(), provider.getTracer('test'));
  const request = {
    model: AiModel.Fast,
    system: 'Answer briefly.',
    messages: [LlmMessages.user('What is the capital of Colombia?')],
    maxTokens: 64,
  };

  beforeAll(() => {
    context.setGlobalContextManager(new StackContextManager().enable());
  });

  afterAll(async () => {
    context.disable();
    await provider.shutdown();
  });

  beforeEach(() => {
    exporter.reset();
  });

  it('records the call with the GenAI attributes and without the conversation', async () => {
    const traced = new TracedLlmProvider(
      new ScriptedLlmProvider([ScriptedLlmProvider.text('Bogota')]),
      tracing,
      'scripted',
    );

    const reply = await traced.complete(request);

    const [span] = exporter.getFinishedSpans();
    expect(span?.name).toBe(`chat ${AiModel.Fast}`);
    expect(span?.kind).toBe(SpanKind.CLIENT);
    expect(span?.attributes).toEqual({
      'gen_ai.operation.name': 'chat',
      'gen_ai.provider.name': 'scripted',
      'gen_ai.request.model': AiModel.Fast,
      'gen_ai.request.max_tokens': 64,
      'gen_ai.response.model': reply.model,
      'gen_ai.response.finish_reasons': [reply.stopReason],
      'gen_ai.usage.input_tokens': reply.usage.inputTokens,
      'gen_ai.usage.output_tokens': reply.usage.outputTokens,
      'gen_ai.usage.cache_read.input_tokens': 0,
      'gen_ai.usage.cache_creation.input_tokens': 0,
    });
    expect(JSON.stringify(span?.attributes)).not.toContain('Colombia');
  });

  it('marks the span with the error code of a failed call', async () => {
    const traced = new TracedLlmProvider(
      new UnavailableProvider(),
      tracing,
      'anthropic',
    );

    await expect(traced.complete(request)).rejects.toMatchObject({
      code: AiErrorCode.ProviderUnavailable,
    });
    const [span] = exporter.getFinishedSpans();
    expect(span?.status).toEqual({
      code: SpanStatusCode.ERROR,
      message: AiErrorCode.ProviderUnavailable,
    });
  });
});
