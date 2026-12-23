import { z } from 'zod';
import { AiError } from '../errors/ai-error.ts';
import { AiModel } from '../llm/ai-model.enum.ts';
import { LlmMessages } from '../llm/llm-messages.ts';
import { LlmProvider } from '../llm/llm-provider.ts';
import { LlmStopReason } from '../llm/llm-stop-reason.enum.ts';
import { AiUsageRecorder } from '../usage/ai-usage-recorder.ts';
import type { AiCallContext } from './ai-call-context.ts';
import type { PromptDefinition } from './prompt-definition.ts';

/**
 * Runs a `PromptDefinition`: asks the model for JSON in the shape of the prompt's output schema, validates the answer
 * with zod before it reaches the use case and records the tokens for the tenant.
 */
export class AiPrompts {
  constructor(
    private readonly provider: LlmProvider,
    private readonly usage: AiUsageRecorder,
  ) {}

  /**
   * Asks the model for the prompt's structured answer to an input and checks it against the output schema.
   * @param context Tenant and user the call is charged to.
   * @param prompt The prompt.
   * @param input Its input.
   * @returns The validated output.
   * @throws AiError `REFUSED` when the model declines, `INVALID_OUTPUT` when the answer is cut short or breaks the
   *   schema, and what the provider throws.
   */
  async run<Input, Output>(
    context: AiCallContext,
    prompt: PromptDefinition<Input, Output>,
    input: Input,
  ): Promise<Output> {
    const reply = await this.provider.complete({
      model: prompt.model ?? AiModel.Default,
      system: prompt.system(),
      messages: [LlmMessages.user(prompt.render(input))],
      maxTokens: prompt.maxTokens,
      outputSchema: z.toJSONSchema(prompt.output),
      ...(prompt.effort === null ? {} : { effort: prompt.effort }),
    });
    await this.usage.record({
      tenantId: context.tenantId,
      userId: context.userId,
      purpose: `${prompt.id}@${prompt.version}`,
      model: reply.model,
      usage: reply.usage,
    });
    if (reply.stopReason === LlmStopReason.Refusal) {
      throw AiError.refused(reply.refusalCategory ?? 'unknown');
    }
    if (reply.stopReason === LlmStopReason.MaxTokens) {
      throw AiError.invalidOutput(prompt.id, 'the answer was cut short');
    }
    return AiPrompts.parse(
      prompt.id,
      prompt.output,
      LlmMessages.textOf(reply.message),
    );
  }

  private static parse<Output>(
    promptId: string,
    schema: z.ZodType<Output>,
    text: string,
  ): Output {
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      throw AiError.invalidOutput(promptId, 'the answer is not JSON');
    }
    const parsed = schema.safeParse(json);
    if (!parsed.success) {
      throw AiError.invalidOutput(promptId, z.prettifyError(parsed.error));
    }
    return parsed.data;
  }
}
