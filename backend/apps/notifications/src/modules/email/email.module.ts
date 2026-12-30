import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { emailCatalogMigrations } from './adapters/migrations/index.ts';
import { EmailFacade } from './application/email.facade.ts';
import { SendEmailUseCase } from './application/send-email.use-case.ts';
import { EmailLedger } from './ports/email-ledger.ts';
import { LedgerRetryWait } from './ports/ledger-retry-wait.ts';
import { RecipientFingerprint } from './ports/recipient-fingerprint.ts';
import { EmailTemplates } from './domain/templates/email-templates.ts';
import { BackoffLedgerRetryWait } from './adapters/backoff-ledger-retry-wait.ts';
import { HmacRecipientFingerprint } from './adapters/hmac-recipient-fingerprint.ts';
import { EmailMessageEntity } from './adapters/entities/email-message.entity.ts';
import { EmailSuppressionEntity } from './adapters/entities/email-suppression.entity.ts';
import { TypeOrmEmailLedger } from './adapters/typeorm-email-ledger.ts';
import { EmailInternalHandler } from './handlers/email.internal.ts';
import { EmailSenderLifecycle } from './adapters/email-sender.lifecycle.ts';
import { NotificationsSettings } from '../../notifications.settings.ts';
import type { Provider } from '@nestjs/common';
import { SesEmailClient } from '@platform/adapters-aws';
import { EmailSender } from './ports/email-sender.ts';
import { EmailSenderSelector } from './adapters/email-sender-selector.ts';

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

/** Transactional and notification email through the provider of `NOTIFICATIONS_EMAIL_SENDER`. */
@Module({
  imports: [
    PersistenceModule.forFeature({
      catalog: true,
      entities: [EmailMessageEntity, EmailSuppressionEntity],
    }),
  ],
  providers: [
    NotificationsSettings,
    ...EmailSenderProviders,
    EmailSenderLifecycle,
    { provide: EmailLedger, useClass: TypeOrmEmailLedger },
    { provide: RecipientFingerprint, useClass: HmacRecipientFingerprint },
    { provide: LedgerRetryWait, useClass: BackoffLedgerRetryWait },
    { provide: EmailTemplates, useValue: new EmailTemplates() },
    SendEmailUseCase,
    { provide: EmailFacade, useExisting: SendEmailUseCase },
    EmailInternalHandler,
  ],
  exports: [EmailFacade],
})
export class EmailModule {
  /** Catalog migrations of the module: the email log and the suppression list. */
  static readonly catalogMigrations = emailCatalogMigrations;
}
