import { z } from 'zod';
import { AiError } from '../errors/ai-error.ts';
import { AiModel } from '../llm/ai-model.enum.ts';
import { LlmMessages } from '../llm/llm-messages.ts';
import { LlmProvider } from '../llm/llm-provider.ts';
import { LlmStopReason } from '../llm/llm-stop-reason.enum.ts';
import { AiCallRecorder } from '../interactions/ai-call-recorder.ts';
import type { AiInteractionLog } from '../interactions/ai-interaction-log.ts';
import type { LlmRequest } from '../llm/llm-types.ts';
import type { AiUsageRecorder } from '../usage/ai-usage-recorder.ts';
import type { AiUserBudget } from '../usage/ai-user-budget.ts';
import type { AiCallContext } from './ai-call-context.ts';
import type { PromptDefinition } from './prompt-definition.ts';

/**
 * Runs a `PromptDefinition`: asks the model for JSON in the shape of the prompt's output schema, validates the answer
 * with zod before it reaches the use case, records the tokens for the tenant and, with a log, the redacted call.
 */
export class AiPrompts {
  private readonly recorder: AiCallRecorder;

  /**
   * @param provider The model.
   * @param usage Where the tokens of each call go.
   * @param interactions Where each call is kept, redacted; `null` keeps none.
   * @param budget Daily token allowance of each user; `null` limits nobody.
   */
  constructor(
    private readonly provider: LlmProvider,
    usage: AiUsageRecorder,
    interactions: AiInteractionLog | null = null,
    budget: AiUserBudget | null = null,
  ) {
    this.recorder = new AiCallRecorder(usage, interactions, budget);
  }

  /**
   * Asks the model for the prompt's structured answer to an input and checks it against the output schema.
   * @param context Tenant and user the call is charged to.
   * @param prompt The prompt.
   * @param input Its input.
   * @returns The validated output.
   * @throws AiError `REFUSED` when the model declines, `INVALID_OUTPUT` when the answer is cut short or breaks the
   *   schema, `USER_LIMIT_REACHED` when the user spent their daily tokens, and what the provider throws.
   */
  async run<Input, Output>(
    context: AiCallContext,
    prompt: PromptDefinition<Input, Output>,
    input: Input,
  ): Promise<Output> {
    const request: LlmRequest = {
      model: prompt.model ?? AiModel.Default,
      system: prompt.system(),
      messages: [LlmMessages.user(prompt.render(input))],
      maxTokens: prompt.maxTokens,
      outputSchema: z.toJSONSchema(prompt.output),
      ...(prompt.effort === null ? {} : { effort: prompt.effort }),
    };
    await this.recorder.ensureAllowed(context);
    const reply = await this.provider.complete(request);
    await this.recorder.record(
      context,
      `${prompt.id}@${prompt.version}`,
      request,
      reply,
    );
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
