import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { ChargeInvoiceUseCase } from './application/charge-invoice.use-case.js';
import { LocalPaymentsFacade } from './application/local-payments.facade.js';
import { PaymentsFacade } from './application/payments.facade.js';
import { RecordPaymentResultUseCase } from './application/record-payment-result.use-case.js';
import { PaymentAttempts } from './ports/payment-attempts.js';
import { PaymentProvider } from './ports/payment-provider.js';
import { PaymentProviderSelector } from './adapters/payment-provider-selector.js';
import { PaymentAttemptEntity } from './adapters/entities/payment-attempt.entity.js';
import { TypeOrmPaymentAttempts } from './adapters/typeorm-payment-attempts.js';
import { BillingSettings } from '../../billing.settings.js';
import { paymentShardMigrations } from './adapters/migrations/index.js';
import { PaymentsTenantMoveManifest } from './adapters/payments-tenant-move.manifest.js';

/** Invoice charging with the `BILLING_PAYMENT_PROVIDER` provider and its log. */
@Module({
  imports: [
    PersistenceModule.forFeature({
      entities: [PaymentAttemptEntity],
    }),
  ],
  providers: [
    BillingSettings,
    {
      provide: PaymentProvider,
      useFactory: (settings: BillingSettings) =>
        new PaymentProviderSelector().select(settings.values),
      inject: [BillingSettings],
    },
    { provide: PaymentAttempts, useClass: TypeOrmPaymentAttempts },
    ChargeInvoiceUseCase,
    RecordPaymentResultUseCase,
    { provide: PaymentsFacade, useClass: LocalPaymentsFacade },
  ],
  exports: [PaymentsFacade],
})
export class PaymentsModule {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = paymentShardMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new PaymentsTenantMoveManifest();
}
