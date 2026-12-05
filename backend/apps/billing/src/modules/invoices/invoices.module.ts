import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { ShardKey } from '@platform/sharding';
import { CollectInvoiceUseCase } from './application/use-cases/collect-invoice.use-case.js';
import { CloseInvoicePeriodsJob } from './handlers/jobs/close-invoice-periods.job.js';
import { CloseInvoicePeriodsUseCase } from './application/use-cases/close-invoice-periods.use-case.js';
import { InvoicesQuery } from './application/queries/invoices.query.js';
import { InvoicesFacade } from './application/invoices.facade.js';
import { IssueInvoiceUseCase } from './application/use-cases/issue-invoice.use-case.js';
import { RecordPaymentNoticeUseCase } from './application/use-cases/record-payment-notice.use-case.js';
import { SettleInvoiceUseCase } from './application/use-cases/settle-invoice.use-case.js';
import { InvoiceMaintenance } from './domain/ports/invoice-maintenance.js';
import { InvoiceNumbering } from './domain/ports/invoice-numbering.js';
import { InvoiceRepository } from './domain/ports/invoice.repository.js';
import { InvoiceLineEntity } from './adapters/persistence/entities/invoice-line.entity.js';
import { InvoiceSequenceEntity } from './adapters/persistence/entities/invoice-sequence.entity.js';
import { InvoiceEntity } from './adapters/persistence/entities/invoice.entity.js';
import { TypeOrmInvoiceMaintenance } from './adapters/persistence/typeorm-invoice-maintenance.js';
import { TypeOrmInvoiceNumbering } from './adapters/persistence/typeorm-invoice-numbering.js';
import { TypeOrmInvoiceRepository } from './adapters/persistence/typeorm-invoice.repository.js';
import { InvoicesController } from './handlers/http/invoices.controller.js';
import { InvoicesInternalOperations } from './handlers/internal/invoices.internal-operations.js';
import { BillingSettings } from '../../billing.settings.js';
import { PaymentsModule } from '../payments/payments.module.js';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module.js';
import { UsageModule } from '../usage/usage.module.js';
import { invoiceShardMigrations } from './adapters/persistence/migrations/index.js';
import { InvoicesTenantMoveManifest } from './adapters/persistence/invoices-tenant-move.manifest.js';

/** Invoices: period closing, numbering, charging and its result. */
@Module({
  imports: [
    PaymentsModule,
    SubscriptionsModule,
    UsageModule,
    PersistenceModule.forFeature({
      entities: [InvoiceEntity, InvoiceLineEntity, InvoiceSequenceEntity],
      sharding: { key: ShardKey.Tenant },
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
    InvoicesQuery,
    { provide: InvoicesFacade, useExisting: InvoicesQuery },
    InvoicesInternalOperations,
  ],
  exports: [InvoicesFacade],
})
export class InvoicesModule {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = invoiceShardMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new InvoicesTenantMoveManifest();
}
