import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { ChargeInvoiceUseCase } from './application/charge-invoice.use-case.ts';
import { LocalPaymentsFacade } from './application/local-payments.facade.ts';
import { PaymentsFacade } from './application/payments.facade.ts';
import { RecordPaymentResultUseCase } from './application/record-payment-result.use-case.ts';
import { PaymentAttempts } from './ports/payment-attempts.ts';
import { PaymentProvider } from './ports/payment-provider.ts';
import { PaymentProviderSelector } from './adapters/payment-provider-selector.ts';
import { PaymentAttemptEntity } from './adapters/entities/payment-attempt.entity.ts';
import { TypeOrmPaymentAttempts } from './adapters/typeorm-payment-attempts.ts';
import { BillingSettings } from '../../billing.settings.ts';
import { paymentShardMigrations } from './adapters/migrations/index.ts';
import { PaymentsTenantMoveManifest } from './adapters/payments-tenant-move.manifest.ts';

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
