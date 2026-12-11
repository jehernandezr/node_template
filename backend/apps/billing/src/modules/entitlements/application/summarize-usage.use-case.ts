import { Injectable } from '@nestjs/common';
import { BillingLimits, type TenantBillingSummary } from '@contracts/billing';
import { InvoicesFacade } from '../../invoices/index.ts';
import {
  SubscriptionsFacade,
  SubscriptionViews,
} from '../../subscriptions/index.ts';
import { GetUsageOverviewUseCase } from './get-usage-overview.use-case.ts';

/** Reads the billing of a tenant as the company console shows it. */
@Injectable()
export class SummarizeUsageUseCase {
  constructor(
    private readonly subscriptions: SubscriptionsFacade,
    private readonly usage: GetUsageOverviewUseCase,
    private readonly invoices: InvoicesFacade,
  ) {}

  /**
   * Summarizes the billing of the tenant in scope.
   * @param tenantId Tenant to read.
   * @returns Its subscription, the usage of each quota in the current period and its open invoices.
   * @throws BillingError `BILLING.SUBSCRIPTION.NOT_FOUND` if the tenant has no subscription.
   */
  async execute(tenantId: string): Promise<TenantBillingSummary> {
    const subscription = SubscriptionViews.of(
      await this.subscriptions.current(),
    );
    const usage = await this.usage.execute(tenantId);
    const openInvoices = await this.invoices.open(
      BillingLimits.maxOpenInvoicesInSummary,
    );
    return { tenantId, subscription, usage: usage.items, openInvoices };
  }
}
