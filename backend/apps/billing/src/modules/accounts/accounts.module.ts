import { Module } from '@nestjs/common';
import { CloseBillingAccountUseCase } from './application/use-cases/close-billing-account.use-case.js';
import { OpenBillingAccountUseCase } from './application/use-cases/open-billing-account.use-case.js';
import { AccountsInternalHandler } from './handlers/accounts.internal.js';
import { InvoicesModule } from '../invoices/invoices.module.js';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module.js';

/** The billing account operations called by the tenant signup saga. */
@Module({
  imports: [InvoicesModule, SubscriptionsModule],
  providers: [
    OpenBillingAccountUseCase,
    CloseBillingAccountUseCase,
    AccountsInternalHandler,
  ],
})
export class AccountsModule {}
