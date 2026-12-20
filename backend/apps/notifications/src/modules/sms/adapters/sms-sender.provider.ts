import type { Provider } from '@nestjs/common';
import { SnsSmsClient } from '@platform/adapters-aws';
import { NotificationsSettings } from '../../../notifications.settings.ts';
import { SmsSender } from '../ports/sms-sender.ts';
import { SmsSenderSelector } from './sms-sender-selector.ts';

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
