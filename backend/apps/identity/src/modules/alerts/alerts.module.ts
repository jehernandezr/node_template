import { Module } from '@nestjs/common';
import { IdentitySettings } from '../../identity.settings.ts';
import { IdentityMailer } from './ports/identity-mailer.ts';
import { IdentitySmsSender } from './ports/identity-sms-sender.ts';
import { SecurityAlerts } from './ports/security-alerts.ts';
import { ConsoleIdentityMailer } from './adapters/console-identity-mailer.ts';
import { ConsoleIdentitySmsSender } from './adapters/console-identity-sms-sender.ts';
import { IdentityMailerSelector } from './adapters/identity-mailer-selector.ts';
import { MemoryIdentityMailer } from './adapters/memory-identity-mailer.ts';
import { MemoryIdentitySmsSender } from './adapters/memory-identity-sms-sender.ts';
import { NotificationsIdentityMailer } from './adapters/notifications-identity-mailer.ts';
import { NotificationsIdentitySmsSender } from './adapters/notifications-identity-sms-sender.ts';
import { OutboxSecurityAlerts } from './adapters/outbox-security-alerts.ts';

/** Security alerts, transactional email and SMS codes. `IDENTITY_MAILER` selects the mailer and the SMS sender. */
@Module({
  providers: [
    MemoryIdentityMailer,
    ConsoleIdentityMailer,
    NotificationsIdentityMailer,
    {
      provide: IdentityMailer,
      useFactory: (
        settings: IdentitySettings,
        memory: MemoryIdentityMailer,
        console: ConsoleIdentityMailer,
        notifications: NotificationsIdentityMailer,
      ): IdentityMailer =>
        new IdentityMailerSelector<IdentityMailer>(
          memory,
          console,
          notifications,
        ).select(settings.values.IDENTITY_MAILER),
      inject: [
        IdentitySettings,
        MemoryIdentityMailer,
        ConsoleIdentityMailer,
        NotificationsIdentityMailer,
      ],
    },
    MemoryIdentitySmsSender,
    ConsoleIdentitySmsSender,
    NotificationsIdentitySmsSender,
    {
      provide: IdentitySmsSender,
      useFactory: (
        settings: IdentitySettings,
        memory: MemoryIdentitySmsSender,
        console: ConsoleIdentitySmsSender,
        notifications: NotificationsIdentitySmsSender,
      ): IdentitySmsSender =>
        new IdentityMailerSelector<IdentitySmsSender>(
          memory,
          console,
          notifications,
        ).select(settings.values.IDENTITY_MAILER),
      inject: [
        IdentitySettings,
        MemoryIdentitySmsSender,
        ConsoleIdentitySmsSender,
        NotificationsIdentitySmsSender,
      ],
    },
    { provide: SecurityAlerts, useClass: OutboxSecurityAlerts },
  ],
  exports: [
    IdentityMailer,
    IdentitySmsSender,
    SecurityAlerts,
    MemoryIdentityMailer,
    MemoryIdentitySmsSender,
  ],
})
export class AlertsModule {}
