import { z } from 'zod';
import type { InboundEmail } from './inbound-email.js';
import { MimePlainText } from './mime-plain-text.js';
import { SesContentEncoding } from './ses-content-encoding.enum.js';
import { SesNotificationType } from './ses-notification-type.enum.js';

/**
 * Reads the SES notification of a received email from an SQS message body: the SNS envelope when the
 * subscription wraps it, or the notification itself with raw message delivery.
 */
export class SesReceivedNotification {
  private static readonly JSON_TEXT = z.string().transform((text, context) => {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      context.addIssue({ code: 'custom', message: 'not JSON' });
      return z.NEVER;
    }
  });
  private static readonly SNS_ENVELOPE = z.object({
    Message: SesReceivedNotification.JSON_TEXT,
  });
  private static readonly NOTIFICATION = z.object({
    notificationType: z.literal(SesNotificationType.Received),
    mail: z.object({
      destination: z.array(z.string()),
      commonHeaders: z.object({ subject: z.string().optional() }),
    }),
    receipt: z.object({
      action: z.object({
        encoding: z.enum(SesContentEncoding).optional(),
      }),
    }),
    content: z.string(),
  });

  /**
   * Parses one SQS message body.
   * @param body The SQS message body.
   * @returns The email, or `undefined` when the body is not an SES received notification with its content.
   */
  static parse(body: string): InboundEmail | undefined {
    const json = SesReceivedNotification.JSON_TEXT.safeParse(body);
    if (!json.success) return undefined;
    const envelope = SesReceivedNotification.SNS_ENVELOPE.safeParse(json.data);
    const notification = SesReceivedNotification.NOTIFICATION.safeParse(
      envelope.success ? envelope.data.Message : json.data,
    );
    if (!notification.success) return undefined;
    const { mail, receipt, content } = notification.data;
    const raw =
      receipt.action.encoding === SesContentEncoding.Base64
        ? Buffer.from(content, 'base64').toString('utf8')
        : content;
    return {
      destination: mail.destination,
      subject: mail.commonHeaders.subject ?? '',
      text: MimePlainText.read(raw) ?? '',
    };
  }
}
