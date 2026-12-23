import { LlmBlockType } from './llm-block-type.enum.ts';
import { LlmRole } from './llm-role.enum.ts';
import type {
  LlmMessage,
  LlmToolCallBlock,
  LlmToolResultBlock,
} from './llm-types.ts';

/** Builds and reads conversation messages. */
export class LlmMessages {
  /**
   * A user message with plain text.
   * @param text What the user says.
   * @returns The message.
   */
  static user(text: string): LlmMessage {
    return {
      role: LlmRole.User,
      content: [{ type: LlmBlockType.Text, text }],
    };
  }

  /**
   * An assistant message with plain text, for a conversation kept by the caller.
   * @param text What the model said.
   * @returns The message.
   */
  static assistant(text: string): LlmMessage {
    return {
      role: LlmRole.Assistant,
      content: [{ type: LlmBlockType.Text, text }],
    };
  }

  /**
   * The user message that returns the results of the tools the model called, all in one message.
   * @param results One result per call.
   * @returns The message.
   */
  static toolResults(results: readonly LlmToolResultBlock[]): LlmMessage {
    return { role: LlmRole.User, content: results };
  }

  /**
   * Joins the text blocks of a message.
   * @param message A message.
   * @returns Its text, empty when it has none.
   */
  static textOf(message: LlmMessage): string {
    return message.content
      .flatMap((block) =>
        block.type === LlmBlockType.Text ? [block.text] : [],
      )
      .join('');
  }

  /**
   * Picks out the calls to tools a model message asks for, so the loop can run them.
   * @param message A message of the model.
   * @returns Its calls, in order.
   */
  static toolCallsOf(message: LlmMessage): readonly LlmToolCallBlock[] {
    return message.content.filter(
      (block): block is LlmToolCallBlock =>
        block.type === LlmBlockType.ToolCall,
    );
  }
}
