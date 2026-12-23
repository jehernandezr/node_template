import { LlmBlockType } from '../llm/llm-block-type.enum.ts';
import { LlmProvider } from '../llm/llm-provider.ts';
import type {
  LlmBlock,
  LlmMessage,
  LlmReply,
  LlmRequest,
} from '../llm/llm-types.ts';
import { PiiRedactor } from './pii-redactor.ts';
import { RedactionSession } from './redaction-session.ts';

/**
 * `LlmProvider` that keeps personal data away from the model: it replaces the data in the texts and tool results of
 * the conversation with placeholders before the call, and puts the values back in the reply's texts and tool inputs,
 * so the user and the tools see the real values. Each call scans the conversation from its start, so a value keeps
 * its placeholder across the turns; what the provider produced (`providerContent`) is sent back as it came, already
 * with placeholders. The system prompt is the service's and is not scanned.
 */
export class RedactingLlmProvider extends LlmProvider {
  /**
   * @param inner The provider that makes the call.
   * @param redactor Finds the personal data.
   */
  constructor(
    private readonly inner: LlmProvider,
    private readonly redactor: PiiRedactor = new PiiRedactor(),
  ) {
    super();
  }

  /**
   * Sends the turn without the personal data and restores it in the answer.
   * @param request Model, system prompt, conversation, tools and output schema.
   * @returns The answer with the real values.
   * @throws AiError what the inner provider throws.
   */
  async complete(request: LlmRequest): Promise<LlmReply> {
    const session = new RedactionSession();
    const reply = await this.inner.complete(
      this.redactRequest(request, session),
    );
    return RedactingLlmProvider.restoreReply(reply, session);
  }

  /**
   * Streams the turn without the personal data and restores it in each piece of text. A piece that ends inside a
   * placeholder is held until the placeholder closes, so the client never sees half of one.
   * @param request Model, system prompt, conversation, tools and output schema.
   * @param onText Receives the restored text, in order.
   * @returns The answer with the real values.
   * @throws AiError what the inner provider throws.
   */
  override async stream(
    request: LlmRequest,
    onText: (delta: string) => void,
  ): Promise<LlmReply> {
    const session = new RedactionSession();
    let held = '';
    const reply = await this.inner.stream(
      this.redactRequest(request, session),
      (delta) => {
        held += delta;
        const open = held.lastIndexOf('[');
        const cut =
          open >= 0 && !held.includes(']', open) && held.length - open <= 32
            ? open
            : held.length;
        if (cut > 0) {
          onText(session.restore(held.slice(0, cut)));
          held = held.slice(cut);
        }
      },
    );
    if (held.length > 0) {
      onText(session.restore(held));
    }
    return RedactingLlmProvider.restoreReply(reply, session);
  }

  private redactRequest(
    request: LlmRequest,
    session: RedactionSession,
  ): LlmRequest {
    return {
      ...request,
      messages: request.messages.map((message) =>
        this.redactMessage(message, session),
      ),
    };
  }

  private static restoreReply(
    reply: LlmReply,
    session: RedactionSession,
  ): LlmReply {
    return {
      ...reply,
      message: {
        ...reply.message,
        content: reply.message.content.map((block) =>
          RedactingLlmProvider.restoreBlock(block, session),
        ),
      },
    };
  }

  private redactMessage(
    message: LlmMessage,
    session: RedactionSession,
  ): LlmMessage {
    return {
      ...message,
      content: message.content.map((block) => {
        switch (block.type) {
          case LlmBlockType.Text:
            return {
              ...block,
              text: this.redactor.redact(block.text, session),
            };
          case LlmBlockType.ToolResult:
            return {
              ...block,
              content: this.redactor.redact(block.content, session),
            };
          case LlmBlockType.ToolCall:
            return {
              ...block,
              input: this.redactValue(block.input, session),
            };
        }
      }),
    };
  }

  private redactValue(value: unknown, session: RedactionSession): unknown {
    return RedactingLlmProvider.mapStrings(value, (text) =>
      this.redactor.redact(text, session),
    );
  }

  private static restoreBlock(
    block: LlmBlock,
    session: RedactionSession,
  ): LlmBlock {
    switch (block.type) {
      case LlmBlockType.Text:
        return { ...block, text: session.restore(block.text) };
      case LlmBlockType.ToolCall:
        return {
          ...block,
          input: RedactingLlmProvider.mapStrings(block.input, (text) =>
            session.restore(text),
          ),
        };
      case LlmBlockType.ToolResult:
        return { ...block, content: session.restore(block.content) };
    }
  }

  private static mapStrings(
    value: unknown,
    map: (text: string) => string,
  ): unknown {
    if (typeof value === 'string') {
      return map(value);
    }
    if (Array.isArray(value)) {
      return value.map((item) => RedactingLlmProvider.mapStrings(item, map));
    }
    if (value !== null && typeof value === 'object') {
      return Object.fromEntries(
        Object.entries(value).map(([key, item]) => [
          key,
          RedactingLlmProvider.mapStrings(item, map),
        ]),
      );
    }
    return value;
  }
}
