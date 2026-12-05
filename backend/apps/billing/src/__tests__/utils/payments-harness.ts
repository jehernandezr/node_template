import type { Clock } from '@platform/kernel';
import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { UnroutedShardScopes } from '@platform/persistence/test-utils';
import { ChargeInvoiceUseCase } from '../../modules/payments/application/use-cases/charge-invoice.use-case.js';
import { LocalPaymentsFacade } from '../../modules/payments/application/local-payments.facade.js';
import { RecordPaymentResultUseCase } from '../../modules/payments/application/use-cases/record-payment-result.use-case.js';
import type { PaymentProvider } from '../../modules/payments/domain/ports/payment-provider.js';
import { NonePaymentProvider } from '../../modules/payments/adapters/payment-providers/none-payment-provider.js';
import { ApprovingPaymentProvider } from './approving-payment-provider.js';
import { InMemoryPaymentAttempts } from './in-memory-payment-attempts.js';

/** The payments module over an approving provider and attempts kept in memory, as the other modules see it. */
export class PaymentsHarness {
  readonly provider = new ApprovingPaymentProvider();
  private readonly shards = new UnroutedShardScopes();
  readonly attempts = new InMemoryPaymentAttempts(this.shards.scope);
  private readonly ids = new SequentialIdGenerator();
  private readonly shard = this.shards.scopes;

  constructor(private readonly clock: Clock) {}

  /** The facade of the module over the provider of `BILLING_PAYMENT_PROVIDER=none`, which never charges. */
  neverCharging(): LocalPaymentsFacade {
    return this.facade(new NonePaymentProvider());
  }

  /** The facade of the module, charging with `provider` and recording notices over these doubles. */
  facade(provider: PaymentProvider = this.provider): LocalPaymentsFacade {
    return new LocalPaymentsFacade(
      new ChargeInvoiceUseCase(
        provider,
        this.attempts,
        this.shard,
        this.ids,
        this.clock,
      ),
      new RecordPaymentResultUseCase(
        this.attempts,
        this.shard,
        this.ids,
        this.clock,
      ),
    );
  }
}
