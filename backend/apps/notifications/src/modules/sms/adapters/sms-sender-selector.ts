import type { SnsSmsClient } from '@platform/adapters-aws';
import { ConfigValidationError } from '@platform/config';
import type { NotificationsConfig } from '../../../notifications.config.ts';
import { SmsSenderKind } from '../../../shared/enums/sms-sender-kind.enum.ts';
import type { SmsSender } from '../ports/sms-sender.ts';
import { InMemorySmsSender } from './in-memory-sms-sender.ts';
import { SnsSmsSender } from './sns-sms-sender.ts';

/**
 * Picks the `SmsSender` that `NOTIFICATIONS_SMS_SENDER` asks for. The SNS client comes from `AwsModule`, so an
 * environment without AWS starts with memory.
 */
export class SmsSenderSelector {
  /** Variable whose presence enables `AwsModule`, and with it the SNS client. */
  static readonly AWS_REGION_VARIABLE = 'AWS_REGION';

  /**
   * @param sns The SMS client of `AwsModule`, or `undefined` when the AWS adapter is not enabled.
   */
  constructor(private readonly sns: SnsSmsClient | undefined) {}

  /**
   * The sender of the configured kind.
   * @param settings Sender kind from the configuration.
   * @returns The sender to inject.
   * @throws ConfigValidationError with SNS when the AWS adapter is not enabled.
   */
  select(
    settings: Pick<NotificationsConfig, 'NOTIFICATIONS_SMS_SENDER'>,
  ): SmsSender {
    switch (settings.NOTIFICATIONS_SMS_SENDER) {
      case SmsSenderKind.Memory:
        return new InMemorySmsSender();
      case SmsSenderKind.Sns:
        return new SnsSmsSender(this.snsClient());
    }
  }

  private snsClient(): SnsSmsClient {
    if (this.sns === undefined) {
      throw new ConfigValidationError([
        {
          path: SmsSenderSelector.AWS_REGION_VARIABLE,
          code: 'required',
          message: 'NOTIFICATIONS_SMS_SENDER=sns needs the AWS adapter',
        },
      ]);
    }
    return this.sns;
  }
}
