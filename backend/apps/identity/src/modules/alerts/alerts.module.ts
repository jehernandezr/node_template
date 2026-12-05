import { Module } from '@nestjs/common';
import { IdentitySettings } from '../../identity.settings.js';
import { IdentityMailer } from './domain/ports/identity-mailer.js';
import { SecurityAlerts } from './domain/ports/security-alerts.js';
import { ConsoleIdentityMailer } from './adapters/email/console-identity-mailer.js';
import { IdentityMailerSelector } from './adapters/email/identity-mailer-selector.js';
import { MemoryIdentityMailer } from './adapters/email/memory-identity-mailer.js';
import { NotificationsIdentityMailer } from './adapters/email/notifications-identity-mailer.js';
import { OutboxSecurityAlerts } from './adapters/messaging/outbox-security-alerts.js';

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
