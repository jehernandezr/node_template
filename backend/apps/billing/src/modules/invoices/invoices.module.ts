import { Module } from '@nestjs/common';
import { LedgerTables, TypeOrmLedger } from '@platform/adapters-postgres';
import { IdGenerator } from '@platform/kernel';
import { Ledger } from '@platform/ledger';
import { RepositoryKit } from '@platform/persistence';
import { PersistenceModule } from '@platform/persistence/nest';
import { ArchiveInvoiceMonthsUseCase } from './application/archive-invoice-months.use-case.ts';
import { ArchiveInvoiceMonthsJob } from './handlers/archive-invoice-months.job.ts';
import { InvoiceBooks } from './application/invoice-books.ts';
import { CollectInvoiceUseCase } from './application/collect-invoice.use-case.ts';
import { CloseInvoicePeriodsJob } from './handlers/close-invoice-periods.job.ts';
import { CloseInvoicePeriodsUseCase } from './application/close-invoice-periods.use-case.ts';
import { LocalInvoicesFacade } from './application/local-invoices.facade.ts';
import { InvoicesFacade } from './application/invoices.facade.ts';
import { IssueInvoiceUseCase } from './application/issue-invoice.use-case.ts';
import { ReconcilePaymentsUseCase } from './application/reconcile-payments.use-case.ts';
import { RecordPaymentNoticeUseCase } from './application/record-payment-notice.use-case.ts';
import { SettleInvoiceUseCase } from './application/settle-invoice.use-case.ts';
import { InvoiceArchive } from './ports/invoice-archive.ts';
import { InvoiceMaintenance } from './ports/invoice-maintenance.ts';
import { InvoiceNumbering } from './ports/invoice-numbering.ts';
import { InvoiceRepository } from './ports/invoice.repository.ts';
import { InvoiceLineEntity } from './adapters/entities/invoice-line.entity.ts';
import { InvoiceSequenceEntity } from './adapters/entities/invoice-sequence.entity.ts';
import { InvoiceEntity } from './adapters/entities/invoice.entity.ts';
import { FilesInvoiceArchive } from './adapters/files-invoice-archive.ts';
import { TypeOrmInvoiceMaintenance } from './adapters/typeorm-invoice-maintenance.ts';
import { TypeOrmInvoiceNumbering } from './adapters/typeorm-invoice-numbering.ts';
import { TypeOrmInvoiceRepository } from './adapters/typeorm-invoice.repository.ts';
import { InvoicesController } from './handlers/invoices.controller.ts';
import { InvoicesInternalHandler } from './handlers/invoices.internal.ts';
import { BillingSettings } from '../../billing.settings.ts';
import { PaymentsModule } from '../payments/payments.module.ts';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module.ts';
import { UsageModule } from '../usage/usage.module.ts';
import { invoiceShardMigrations } from './adapters/migrations/index.ts';
import { InvoicesTenantMoveManifest } from './adapters/invoices-tenant-move.manifest.ts';

/**
 * Invoices: period closing, numbering, charging, its result, the tenant's book of them, its reconciliation with the
 * provider settlement and the archive of closed months.
 */
@Module({
  imports: [
    PaymentsModule,
    SubscriptionsModule,
    UsageModule,
    PersistenceModule.forFeature({
      entities: [
        InvoiceEntity,
        InvoiceLineEntity,
        InvoiceSequenceEntity,
        ...LedgerTables.entities,
      ],
    }),
  ],
  controllers: [InvoicesController],
  providers: [
    BillingSettings,
    { provide: InvoiceRepository, useClass: TypeOrmInvoiceRepository },
    { provide: InvoiceNumbering, useClass: TypeOrmInvoiceNumbering },
    { provide: InvoiceMaintenance, useClass: TypeOrmInvoiceMaintenance },
    { provide: InvoiceArchive, useClass: FilesInvoiceArchive },
    {
      provide: Ledger,
      useFactory: (kit: RepositoryKit, ids: IdGenerator) =>
        new TypeOrmLedger(kit, ids),
      inject: [RepositoryKit, IdGenerator],
    },
    InvoiceBooks,
    IssueInvoiceUseCase,
    SettleInvoiceUseCase,
    RecordPaymentNoticeUseCase,
    ReconcilePaymentsUseCase,
    CollectInvoiceUseCase,
    CloseInvoicePeriodsUseCase,
    CloseInvoicePeriodsJob,
    ArchiveInvoiceMonthsUseCase,
    ArchiveInvoiceMonthsJob,
    LocalInvoicesFacade,
    { provide: InvoicesFacade, useExisting: LocalInvoicesFacade },
    InvoicesInternalHandler,
  ],
  exports: [InvoicesFacade],
})
export class InvoicesModule {
  /** Shard migrations of the module, the book's first, in timestamp order. */
  static readonly shardMigrations = [
    ...LedgerTables.shardMigrations,
    ...invoiceShardMigrations,
  ];

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new InvoicesTenantMoveManifest();
}
