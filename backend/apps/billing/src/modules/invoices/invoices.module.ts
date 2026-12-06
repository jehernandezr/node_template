import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { CollectInvoiceUseCase } from './application/collect-invoice.use-case.js';
import { CloseInvoicePeriodsJob } from './handlers/close-invoice-periods.job.js';
import { CloseInvoicePeriodsUseCase } from './application/close-invoice-periods.use-case.js';
import { LocalInvoicesFacade } from './application/local-invoices.facade.js';
import { InvoicesFacade } from './application/invoices.facade.js';
import { IssueInvoiceUseCase } from './application/issue-invoice.use-case.js';
import { RecordPaymentNoticeUseCase } from './application/record-payment-notice.use-case.js';
import { SettleInvoiceUseCase } from './application/settle-invoice.use-case.js';
import { InvoiceMaintenance } from './ports/invoice-maintenance.js';
import { InvoiceNumbering } from './ports/invoice-numbering.js';
import { InvoiceRepository } from './ports/invoice.repository.js';
import { InvoiceLineEntity } from './adapters/entities/invoice-line.entity.js';
import { InvoiceSequenceEntity } from './adapters/entities/invoice-sequence.entity.js';
import { InvoiceEntity } from './adapters/entities/invoice.entity.js';
import { TypeOrmInvoiceMaintenance } from './adapters/typeorm-invoice-maintenance.js';
import { TypeOrmInvoiceNumbering } from './adapters/typeorm-invoice-numbering.js';
import { TypeOrmInvoiceRepository } from './adapters/typeorm-invoice.repository.js';
import { InvoicesController } from './handlers/invoices.controller.js';
import { InvoicesInternalHandler } from './handlers/invoices.internal.js';
import { BillingSettings } from '../../billing.settings.js';
import { PaymentsModule } from '../payments/payments.module.js';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module.js';
import { UsageModule } from '../usage/usage.module.js';
import { invoiceShardMigrations } from './adapters/migrations/index.js';
import { InvoicesTenantMoveManifest } from './adapters/invoices-tenant-move.manifest.js';

/** Invoices: period closing, numbering, charging and its result. */
@Module({
  imports: [
    PaymentsModule,
    SubscriptionsModule,
    UsageModule,
    PersistenceModule.forFeature({
      entities: [InvoiceEntity, InvoiceLineEntity, InvoiceSequenceEntity],
    }),
  ],
  controllers: [InvoicesController],
  providers: [
    BillingSettings,
    { provide: InvoiceRepository, useClass: TypeOrmInvoiceRepository },
    { provide: InvoiceNumbering, useClass: TypeOrmInvoiceNumbering },
    { provide: InvoiceMaintenance, useClass: TypeOrmInvoiceMaintenance },
    IssueInvoiceUseCase,
    SettleInvoiceUseCase,
    RecordPaymentNoticeUseCase,
    CollectInvoiceUseCase,
    CloseInvoicePeriodsUseCase,
    CloseInvoicePeriodsJob,
    LocalInvoicesFacade,
    { provide: InvoicesFacade, useExisting: LocalInvoicesFacade },
    InvoicesInternalHandler,
  ],
  exports: [InvoicesFacade],
})
export class InvoicesModule {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = invoiceShardMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new InvoicesTenantMoveManifest();
}
