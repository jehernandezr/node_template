import { Module } from '@nestjs/common';
import { IdentitySettings } from '../../identity.settings.js';
import { IdentityMailer } from './ports/identity-mailer.js';
import { SecurityAlerts } from './ports/security-alerts.js';
import { ConsoleIdentityMailer } from './adapters/console-identity-mailer.js';
import { IdentityMailerSelector } from './adapters/identity-mailer-selector.js';
import { MemoryIdentityMailer } from './adapters/memory-identity-mailer.js';
import { NotificationsIdentityMailer } from './adapters/notifications-identity-mailer.js';
import { OutboxSecurityAlerts } from './adapters/outbox-security-alerts.js';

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
