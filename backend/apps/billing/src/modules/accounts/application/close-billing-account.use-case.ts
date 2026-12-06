import { Injectable } from '@nestjs/common';
import {
  BillingErrorCode,
  type BillingAccountClosed,
} from '@contracts/billing';
import { BillingError } from '../../../shared/errors/billing.error.ts';
import { InvoicesFacade } from '../../invoices/index.ts';
import { SubscriptionsFacade } from '../../subscriptions/index.ts';

/** Closes the billing account of a tenant whose creation is compensated, only if it was never invoiced. */
@Injectable()
export class CloseBillingAccountUseCase {
  constructor(
    private readonly subscriptions: SubscriptionsFacade,
    private readonly invoices: InvoicesFacade,
  ) {}

  /**
   * Closes the billing account of a tenant whose creation is compensated, deleting its subscription.
   * @param tenantId Tenant whose account closes.
   * @returns Whether a subscription was deleted.
   * @throws BillingError `BILLING.INVOICE.INVALID_STATE` if the tenant already has invoices.
   */
  async execute(tenantId: string): Promise<BillingAccountClosed> {
    if (await this.invoices.hasInvoices()) {
      throw new BillingError(BillingErrorCode.InvoiceInvalidState);
    }
    await this.subscriptions.remove();
    return { tenantId };
  }
}
