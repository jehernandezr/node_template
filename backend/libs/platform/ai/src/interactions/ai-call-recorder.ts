import { LlmMessages } from '../llm/llm-messages.ts';
import { LlmRole } from '../llm/llm-role.enum.ts';
import type { LlmReply, LlmRequest } from '../llm/llm-types.ts';
import type { AiCallContext } from '../prompts/ai-call-context.ts';
import { PiiRedactor } from '../redaction/pii-redactor.ts';
import { RedactionSession } from '../redaction/redaction-session.ts';
import type { AiUsageRecorder } from '../usage/ai-usage-recorder.ts';
import type { AiInteractionLog } from './ai-interaction-log.ts';

/**
 * What `AiPrompts` and `AiToolLoop` do after each model call: send the tokens to the usage recorder and, when the
 * service keeps a log, the call with the personal data of its texts replaced by placeholders.
 */
export class AiCallRecorder {
  private readonly redactor = new PiiRedactor();

  constructor(
    private readonly usage: AiUsageRecorder,
    private readonly interactions: AiInteractionLog | null,
  ) {}

  /**
   * Records one call.
   * @param context Tenant and user it ran for.
   * @param purpose What asked for it.
   * @param request What was sent.
   * @param reply What came back.
   */
  async record(
    context: AiCallContext,
    purpose: string,
    request: LlmRequest,
    reply: LlmReply,
  ): Promise<void> {
    await this.usage.record({
      tenantId: context.tenantId,
      userId: context.userId,
      purpose,
      model: reply.model,
      usage: reply.usage,
    });
    if (this.interactions === null) {
      return;
    }
    const session = new RedactionSession();
    const lastUser = [...request.messages]
      .reverse()
      .find((message) => message.role === LlmRole.User);
    await this.interactions.record({
      tenantId: context.tenantId,
      userId: context.userId,
      purpose,
      model: reply.model,
      input:
        lastUser === undefined
          ? ''
          : this.redactor.redact(LlmMessages.textOf(lastUser), session),
      output: this.redactor.redact(LlmMessages.textOf(reply.message), session),
      toolCalls: LlmMessages.toolCallsOf(reply.message).map(
        (call) => call.name,
      ),
      stopReason: reply.stopReason,
      usage: reply.usage,
    });
  }
}
