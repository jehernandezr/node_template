import { z } from 'zod';
import { AiError } from '../errors/ai-error.ts';
import { AiCallRecorder } from '../interactions/ai-call-recorder.ts';
import type { AiInteractionLog } from '../interactions/ai-interaction-log.ts';
import { LlmBlockType } from '../llm/llm-block-type.enum.ts';
import { LlmMessages } from '../llm/llm-messages.ts';
import { LlmProvider } from '../llm/llm-provider.ts';
import { LlmStopReason } from '../llm/llm-stop-reason.enum.ts';
import type {
  LlmRequest,
  LlmToolCallBlock,
  LlmToolResultBlock,
} from '../llm/llm-types.ts';
import type { AiCallContext } from '../prompts/ai-call-context.ts';
import type { AiUsageRecorder } from '../usage/ai-usage-recorder.ts';
import type { AiUserBudget } from '../usage/ai-user-budget.ts';
import type { AiTool } from './ai-tool.ts';
import type { AiEffort } from '../llm/ai-effort.enum.ts';
import type { AiModel } from '../llm/ai-model.enum.ts';
import type { LlmMessage } from '../llm/llm-types.ts';

/** The model answered: its text and the whole conversation, to continue it later. */
export interface AiLoopAnswer {
  readonly answer: string;
  readonly pending: null;
  readonly messages: readonly LlmMessage[];
}

/**
 * The model called a tool that needs the user's confirmation. The caller asks the user and passes the decision to
 * `AiToolLoop.confirm` with these messages.
 */
export interface AiLoopPending {
  readonly answer: null;
  readonly pending: LlmToolCallBlock;
  readonly messages: readonly LlmMessage[];
}

/** How a run of the tool loop ended. */
export type AiLoopOutcome = AiLoopAnswer | AiLoopPending;

/** What a tool loop runs: the model, its instructions, the tools it may call and the conversation so far. */
export interface AiConversation {
  readonly purpose: string;
  readonly model: AiModel;
  readonly system: string;
  readonly tools: readonly AiTool[];
  readonly messages: readonly LlmMessage[];
  readonly effort?: AiEffort;
  readonly maxTokens?: number;
  readonly maxTurns?: number;
}

/**
 * Runs a conversation with tools: it calls the model, runs the tools it asks for and sends every result back in one
 * message, until the model answers or a tool needs the user's confirmation. A tool input that breaks its schema, an
 * unknown tool or a tool that throws goes back to the model as an error result, so it can correct itself.
 */
export class AiToolLoop {
  static readonly DEFAULT_MAX_TURNS = 10;
  static readonly DEFAULT_MAX_TOKENS = 16_000;
  static readonly DECLINED = 'The user declined this action.';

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
   * Continues a conversation whose last message is the user's.
   * @param context Tenant and user the tools run for and the usage is charged to.
   * @param conversation Model, instructions, tools and messages.
   * @param onText When set, receives the model's text as it is written, for a client that shows it live.
   * @returns The answer, or the call that waits for confirmation.
   * @throws AiError `REFUSED` when the model declines, `TURN_LIMIT` when it keeps calling tools past `maxTurns` and
   *   `USER_LIMIT_REACHED` when the user spent their daily tokens.
   */
  async run(
    context: AiCallContext,
    conversation: AiConversation,
    onText: ((delta: string) => void) | null = null,
  ): Promise<AiLoopOutcome> {
    const messages = [...conversation.messages];
    const maxTurns = conversation.maxTurns ?? AiToolLoop.DEFAULT_MAX_TURNS;
    for (let turn = 0; turn < maxTurns; turn += 1) {
      const request: LlmRequest = {
        model: conversation.model,
        system: conversation.system,
        messages: [...messages],
        maxTokens: conversation.maxTokens ?? AiToolLoop.DEFAULT_MAX_TOKENS,
        tools: conversation.tools.map((tool) => ({
          name: tool.name,
          description: tool.description,
          inputSchema: z.toJSONSchema(tool.input),
        })),
        ...(conversation.effort === undefined
          ? {}
          : { effort: conversation.effort }),
      };
      await this.recorder.ensureAllowed(context);
      const reply =
        onText === null
          ? await this.provider.complete(request)
          : await this.provider.stream(request, onText);
      await this.recorder.record(context, conversation.purpose, request, reply);
      if (reply.stopReason === LlmStopReason.Refusal) {
        throw AiError.refused(reply.refusalCategory ?? 'unknown');
      }
      messages.push(reply.message);
      const calls = LlmMessages.toolCallsOf(reply.message);
      if (reply.stopReason !== LlmStopReason.ToolUse || calls.length === 0) {
        return {
          answer: LlmMessages.textOf(reply.message),
          pending: null,
          messages,
        };
      }
      const pending = calls.find(
        (call) => AiToolLoop.toolOf(conversation, call)?.confirm === true,
      );
      if (pending !== undefined) {
        return { answer: null, pending, messages };
      }
      messages.push(
        LlmMessages.toolResults(
          await this.runAll(context, conversation, calls, true),
        ),
      );
    }
    throw AiError.turnLimit(maxTurns);
  }

  /**
   * Resumes a conversation that waits for confirmation: runs the calls of the last model message, the confirmed one
   * only if the user approved it, and continues the loop.
   * @param context Tenant and user of the conversation.
   * @param conversation The conversation with the messages `run` returned.
   * @param approved Whether the user approved the pending call.
   * @param onText When set, receives the model's text as it is written.
   * @returns The next outcome.
   */
  async confirm(
    context: AiCallContext,
    conversation: AiConversation,
    approved: boolean,
    onText: ((delta: string) => void) | null = null,
  ): Promise<AiLoopOutcome> {
    const last = conversation.messages.at(-1);
    const calls = last === undefined ? [] : LlmMessages.toolCallsOf(last);
    return this.run(
      context,
      {
        ...conversation,
        messages: [
          ...conversation.messages,
          LlmMessages.toolResults(
            await this.runAll(context, conversation, calls, approved),
          ),
        ],
      },
      onText,
    );
  }

  private runAll(
    context: AiCallContext,
    conversation: AiConversation,
    calls: readonly LlmToolCallBlock[],
    approved: boolean,
  ): Promise<LlmToolResultBlock[]> {
    return Promise.all(
      calls.map((call) => this.runOne(context, conversation, call, approved)),
    );
  }

  private async runOne(
    context: AiCallContext,
    conversation: AiConversation,
    call: LlmToolCallBlock,
    approved: boolean,
  ): Promise<LlmToolResultBlock> {
    const tool = AiToolLoop.toolOf(conversation, call);
    if (tool === null) {
      return AiToolLoop.result(call, `Unknown tool ${call.name}.`, true);
    }
    if (tool.confirm && !approved) {
      return AiToolLoop.result(call, AiToolLoop.DECLINED, true);
    }
    const input = tool.input.safeParse(call.input);
    if (!input.success) {
      return AiToolLoop.result(call, z.prettifyError(input.error), true);
    }
    try {
      return AiToolLoop.result(
        call,
        await tool.run(context, input.data),
        false,
      );
    } catch (error) {
      return AiToolLoop.result(
        call,
        error instanceof Error ? error.message : String(error),
        true,
      );
    }
  }

  private static toolOf(
    conversation: AiConversation,
    call: LlmToolCallBlock,
  ): AiTool | null {
    return conversation.tools.find((tool) => tool.name === call.name) ?? null;
  }

  private static result(
    call: LlmToolCallBlock,
    content: string,
    isError: boolean,
  ): LlmToolResultBlock {
    return {
      type: LlmBlockType.ToolResult,
      callId: call.id,
      content,
      isError,
    };
  }
}
