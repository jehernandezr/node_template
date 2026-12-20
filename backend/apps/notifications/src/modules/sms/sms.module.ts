import { Module } from '@nestjs/common';
import { NotificationsSettings } from '../../notifications.settings.ts';
import { SmsSenderProviders } from './adapters/sms-sender.provider.ts';
import { SmsInternalHandler } from './handlers/sms.internal.ts';

/** One-time codes by SMS through the provider of `NOTIFICATIONS_SMS_SENDER`. */
@Module({
  providers: [NotificationsSettings, ...SmsSenderProviders, SmsInternalHandler],
})
export class SmsModule {}
