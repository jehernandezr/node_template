import type { Provider } from '@nestjs/common';
import { SesEmailClient } from '@platform/adapters-aws';
import { NotificationsSettings } from '../../../notifications.settings.ts';
import { EmailSender } from '../ports/email-sender.ts';
import { EmailSenderSelector } from './email-sender-selector.ts';

/** The `EmailSender` that `EmailSenderSelector` picks from `NOTIFICATIONS_EMAIL_SENDER`. */
export const EmailSenderProviders: Provider[] = [
  {
    provide: EmailSender,
    useFactory: (
      settings: NotificationsSettings,
      ses: SesEmailClient | undefined,
    ): EmailSender => new EmailSenderSelector(ses).select(settings.values),
    inject: [NotificationsSettings, { token: SesEmailClient, optional: true }],
  },
];
