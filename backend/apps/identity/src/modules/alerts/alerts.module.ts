import { Module } from '@nestjs/common';
import { IdentitySettings } from '../../identity.settings.ts';
import { IdentityMailer } from './ports/identity-mailer.ts';
import { SecurityAlerts } from './ports/security-alerts.ts';
import { ConsoleIdentityMailer } from './adapters/console-identity-mailer.ts';
import { IdentityMailerSelector } from './adapters/identity-mailer-selector.ts';
import { MemoryIdentityMailer } from './adapters/memory-identity-mailer.ts';
import { NotificationsIdentityMailer } from './adapters/notifications-identity-mailer.ts';
import { OutboxSecurityAlerts } from './adapters/outbox-security-alerts.ts';

/** Security alerts and transactional email. The mailer is selected with `IDENTITY_MAILER`. */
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
        new IdentityMailerSelector(memory, console, notifications).select(
          settings.values.IDENTITY_MAILER,
        ),
      inject: [
        IdentitySettings,
        MemoryIdentityMailer,
        ConsoleIdentityMailer,
        NotificationsIdentityMailer,
      ],
    },
    { provide: SecurityAlerts, useClass: OutboxSecurityAlerts },
  ],
  exports: [IdentityMailer, SecurityAlerts, MemoryIdentityMailer],
})
export class AlertsModule {}
