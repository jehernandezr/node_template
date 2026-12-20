import { Injectable } from '@nestjs/common';
import {
  SendSmsRpc,
  type SendSmsInput,
  type SendSmsResult,
} from '@contracts/notifications';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { RpcOutcome } from '@platform/primitives';
import { NotificationsDefaults } from '../../../shared/constants/notifications-defaults.constants.ts';
import { SmsText } from '../domain/sms-text.ts';
import { SmsSender } from '../ports/sms-sender.ts';

/** One-time codes by SMS requested by another service: the code travels through here and never through the bus. */
@Injectable()
export class SmsInternalHandler {
  constructor(private readonly sender: SmsSender) {}

  /**
   * Internal RPC that sends the text of a template, with the code, to a phone number.
   * @param input Template, number, locale and code.
   * @returns An empty success once the provider accepts the message.
   */
  @InternalHandler(SendSmsRpc)
  async send(input: SendSmsInput): Promise<HandlerResult<SendSmsResult>> {
    await this.sender.send(
      input.to,
      SmsText.render(
        input.template,
        input.locale ?? NotificationsDefaults.defaultLocale,
        input.code,
      ),
    );
    return { outcome: RpcOutcome.success({}) };
  }
}
