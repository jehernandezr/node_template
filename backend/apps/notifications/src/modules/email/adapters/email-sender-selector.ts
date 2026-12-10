import type { SesEmailClient } from '@platform/adapters-aws';
import { ConfigValidationError } from '@platform/config';
import type { NotificationsConfig } from '../../../notifications.config.ts';
import { EmailSenderKind } from '../../../shared/enums/email-sender-kind.enum.ts';
import type { EmailSender } from '../ports/email-sender.ts';
import { InMemoryEmailSender } from './in-memory-email-sender.ts';
import { SesEmailSender } from './ses-email-sender.ts';

/**
 * Picks the `EmailSender` that `NOTIFICATIONS_EMAIL_SENDER` asks for. The SES client comes from `AwsModule`, which
 * also closes it, so an environment without AWS starts with memory.
 */
export class EmailSenderSelector {
  /** Variable whose presence enables `AwsModule`, and with it the SES client. */
  static readonly AWS_REGION_VARIABLE = 'AWS_REGION';

  /**
   * @param ses The SES client of `AwsModule`, or `undefined` when the AWS adapter is not enabled.
   */
  constructor(private readonly ses: SesEmailClient | undefined) {}

  /**
   * The sender of the configured kind.
   * @param settings Sender kind from the configuration.
   * @returns The sender to inject.
   * @throws ConfigValidationError with SES when the AWS adapter is not enabled.
   */
  select(
    settings: Pick<NotificationsConfig, 'NOTIFICATIONS_EMAIL_SENDER'>,
  ): EmailSender {
    switch (settings.NOTIFICATIONS_EMAIL_SENDER) {
      case EmailSenderKind.Memory:
        return new InMemoryEmailSender();
      case EmailSenderKind.Ses:
        return new SesEmailSender(this.sesClient());
    }
  }

  private sesClient(): SesEmailClient {
    if (this.ses === undefined) {
      throw new ConfigValidationError([
        {
          path: EmailSenderSelector.AWS_REGION_VARIABLE,
          code: 'required',
          message: 'NOTIFICATIONS_EMAIL_SENDER=ses needs the AWS adapter',
        },
      ]);
    }
    return this.ses;
  }
}
