import { Module } from '@nestjs/common';
import { CloseBillingAccountUseCase } from './application/close-billing-account.use-case.ts';
import { OpenBillingAccountUseCase } from './application/open-billing-account.use-case.ts';
import { AccountsInternalHandler } from './handlers/accounts.internal.ts';
import { InvoicesModule } from '../invoices/invoices.module.ts';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module.ts';

/** The billing account calls called by the tenant signup saga. */
@Module({
  imports: [InvoicesModule, SubscriptionsModule],
  providers: [
    OpenBillingAccountUseCase,
    CloseBillingAccountUseCase,
    AccountsInternalHandler,
  ],
})
export class AccountsModule {}
