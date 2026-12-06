import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { emailCatalogMigrations } from './adapters/migrations/index.js';
import { EmailFacade } from './application/email.facade.js';
import { SendEmailUseCase } from './application/send-email.use-case.js';
import { EmailLedger } from './ports/email-ledger.js';
import { LedgerRetryWait } from './ports/ledger-retry-wait.js';
import { RecipientFingerprint } from './ports/recipient-fingerprint.js';
import { EmailTemplates } from './domain/templates/email-templates.js';
import { BackoffLedgerRetryWait } from './adapters/backoff-ledger-retry-wait.js';
import { HmacRecipientFingerprint } from './adapters/hmac-recipient-fingerprint.js';
import { EmailMessageEntity } from './adapters/entities/email-message.entity.js';
import { EmailSuppressionEntity } from './adapters/entities/email-suppression.entity.js';
import { TypeOrmEmailLedger } from './adapters/typeorm-email-ledger.js';
import { EmailInternalHandler } from './handlers/email.internal.js';
import { EmailSenderLifecycle } from './adapters/email-sender.lifecycle.js';
import { EmailSenderProviders } from './adapters/email-sender.provider.js';
import { NotificationsSettings } from '../../notifications.settings.js';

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
