import { Module } from '@nestjs/common';
import { CloseBillingAccountUseCase } from './application/use-cases/close-billing-account.use-case.js';
import { OpenBillingAccountUseCase } from './application/use-cases/open-billing-account.use-case.js';
import { AccountsInternalOperations } from './handlers/internal/accounts.internal-operations.js';
import { InvoicesModule } from '../invoices/invoices.module.js';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module.js';

/** The billing account operations called by the tenant signup saga. */
@Module({
  imports: [InvoicesModule, SubscriptionsModule],
  providers: [
    OpenBillingAccountUseCase,
    CloseBillingAccountUseCase,
    AccountsInternalOperations,
  ],
})
export class AccountsModule {}
