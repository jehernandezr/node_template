import { LlmBlockType } from './llm-block-type.enum.ts';
import { LlmProvider } from './llm-provider.ts';
import { LlmRole } from './llm-role.enum.ts';
import { LlmStopReason } from './llm-stop-reason.enum.ts';
import type { LlmBlock, LlmReply, LlmRequest } from './llm-types.ts';

/** A scripted turn: the blocks the model answers with and why it stops. */
export interface ScriptedTurn {
  readonly content: readonly LlmBlock[];
  readonly stopReason: LlmStopReason;
  readonly refusalCategory?: string;
}

/**
 * Local `LlmProvider` without a model: it answers each call with the next scripted turn (the last one repeats) and
 * records every request. Tokens are counted as one per four characters, so usage is visible without a provider.
 */
export class ScriptedLlmProvider extends LlmProvider {
  readonly requests: LlmRequest[] = [];
  private readonly turns: ScriptedTurn[];

  constructor(turns: readonly ScriptedTurn[]) {
    super();
    this.turns = [...turns];
  }

  /**
   * A turn that ends with text.
   * @param text What the model says; JSON when the request has an output schema.
   * @returns The turn.
   */
  static text(text: string): ScriptedTurn {
    return {
      content: [{ type: LlmBlockType.Text, text }],
      stopReason: LlmStopReason.EndTurn,
    };
  }

  /**
   * A turn that calls one tool.
   * @param id Id of the call.
   * @param name Tool to call.
   * @param input Input of the call.
   * @returns The turn.
   */
  static toolCall(id: string, name: string, input: unknown): ScriptedTurn {
    return {
      content: [{ type: LlmBlockType.ToolCall, id, name, input }],
      stopReason: LlmStopReason.ToolUse,
    };
  }

  /**
   * A turn the model declines.
   * @param category Category of the refusal.
   * @returns The turn.
   */
  static refusal(category: string): ScriptedTurn {
    return {
      content: [],
      stopReason: LlmStopReason.Refusal,
      refusalCategory: category,
    };
  }

  override async complete(request: LlmRequest): Promise<LlmReply> {
    this.requests.push(request);
    const turn =
      (this.turns.length > 1 ? this.turns.shift() : this.turns[0]) ??
      ScriptedLlmProvider.text('');
    return {
      message: { role: LlmRole.Assistant, content: turn.content },
      stopReason: turn.stopReason,
      model: request.model,
      usage: {
        inputTokens: ScriptedLlmProvider.tokens(
          request.system + JSON.stringify(request.messages),
        ),
        outputTokens: ScriptedLlmProvider.tokens(JSON.stringify(turn.content)),
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
      },
      refusalCategory: turn.refusalCategory ?? null,
    };
  }

  private static tokens(text: string): number {
    return Math.ceil(text.length / 4);
  }
}
