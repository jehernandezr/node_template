import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { emailCatalogMigrations } from './adapters/persistence/migrations/index.js';
import { EmailFacade } from './application/email.facade.js';
import { SendEmailUseCase } from './application/use-cases/send-email.use-case.js';
import { EmailLedger } from './domain/ports/email-ledger.js';
import { LedgerRetryWait } from './domain/ports/ledger-retry-wait.js';
import { RecipientFingerprint } from './domain/ports/recipient-fingerprint.js';
import { EmailTemplates } from './domain/templates/email-templates.js';
import { BackoffLedgerRetryWait } from './adapters/timers/backoff-ledger-retry-wait.js';
import { HmacRecipientFingerprint } from './adapters/crypto/hmac-recipient-fingerprint.js';
import { EmailMessageEntity } from './adapters/persistence/entities/email-message.entity.js';
import { EmailSuppressionEntity } from './adapters/persistence/entities/email-suppression.entity.js';
import { TypeOrmEmailLedger } from './adapters/persistence/typeorm-email-ledger.js';
import { EmailInternalOperations } from './handlers/internal/email.internal-operations.js';
import { EmailSenderLifecycle } from './adapters/senders/email-sender.lifecycle.js';
import { EmailSenderProviders } from './adapters/senders/email-sender.provider.js';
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
    EmailInternalOperations,
  ],
  exports: [EmailFacade],
})
export class EmailModule {
  /** Catalog migrations of the module: the email log and the suppression list. */
  static readonly catalogMigrations = emailCatalogMigrations;
}
