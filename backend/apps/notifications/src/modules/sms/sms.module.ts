import { Module } from '@nestjs/common';
import { NotificationsSettings } from '../../notifications.settings.ts';
import { SmsInternalHandler } from './handlers/sms.internal.ts';
import type { Provider } from '@nestjs/common';
import { SnsSmsClient } from '@platform/adapters-aws';
import { SmsSender } from './ports/sms-sender.ts';
import { SmsSenderSelector } from './adapters/sms-sender-selector.ts';

/** The `SmsSender` that `SmsSenderSelector` picks from `NOTIFICATIONS_SMS_SENDER`. */
export const SmsSenderProviders: Provider[] = [
  {
    provide: SmsSender,
    useFactory: (
      settings: NotificationsSettings,
      sns: SnsSmsClient | undefined,
    ): SmsSender => new SmsSenderSelector(sns).select(settings.values),
    inject: [NotificationsSettings, { token: SnsSmsClient, optional: true }],
  },
];

/** One-time codes by SMS through the provider of `NOTIFICATIONS_SMS_SENDER`. */
@Module({
  providers: [NotificationsSettings, ...SmsSenderProviders, SmsInternalHandler],
})
export class SmsModule {}
