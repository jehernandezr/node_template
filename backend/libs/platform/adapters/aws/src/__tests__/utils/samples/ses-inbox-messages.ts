import { SesContentEncoding } from '../../../ses/ses-content-encoding.enum.ts';
import { SesNotificationType } from '../../../ses/ses-notification-type.enum.ts';

/** An email to put in a test SES notification. */
export interface TestEmail {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
}

/** Builds SES received notifications and the SQS bodies SNS delivers them in, as the real pipeline does. */
export class SesInboxMessages {
  /**
   * The raw MIME message SES stores: a multipart/alternative with a quoted-printable text part.
   * @param email The email.
   * @returns The raw message.
   */
  static mime(email: TestEmail): string {
    return [
      `To: ${email.to}`,
      `Subject: ${email.subject}`,
      'Content-Type: multipart/alternative; boundary="b1"',
      '',
      '--b1',
      'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: quoted-printable',
      '',
      email.text,
      '--b1',
      'Content-Type: text/html; charset=UTF-8',
      '',
      `<p>${email.text}</p>`,
      '--b1--',
      '',
    ].join('\r\n');
  }

  /**
   * The SES notification of a received email.
   * @param email The email.
   * @param encoding How the SNS action encodes the content.
   * @returns The notification object.
   */
  static notification(
    email: TestEmail,
    encoding = SesContentEncoding.Utf8,
  ): Record<string, unknown> {
    const mime = SesInboxMessages.mime(email);
    return {
      notificationType: SesNotificationType.Received,
      mail: {
        destination: [email.to],
        commonHeaders: { to: [email.to], subject: email.subject },
      },
      receipt: { action: { type: 'SNS', encoding } },
      content:
        encoding === SesContentEncoding.Base64
          ? Buffer.from(mime).toString('base64')
          : mime,
    };
  }

  /**
   * The SQS body of the notification inside its SNS envelope.
   * @param email The email.
   * @param encoding How the SNS action encodes the content.
   * @returns The body.
   */
  static snsBody(email: TestEmail, encoding = SesContentEncoding.Utf8): string {
    return JSON.stringify({
      Type: 'Notification',
      Message: JSON.stringify(SesInboxMessages.notification(email, encoding)),
    });
  }
}
