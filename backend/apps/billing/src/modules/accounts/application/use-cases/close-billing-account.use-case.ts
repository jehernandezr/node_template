import { Injectable } from '@nestjs/common';
import {
  BillingErrorCode,
  type BillingAccountClosed,
} from '@contracts/billing';
import { BillingError } from '../../../../shared/errors/billing.error.js';
import { InvoicesFacade } from '../../../invoices/index.js';
import { SubscriptionsFacade } from '../../../subscriptions/index.js';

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
    if (await this.invoices.hasInvoices(tenantId)) {
      throw new BillingError(BillingErrorCode.InvoiceInvalidState);
    }
    await this.subscriptions.remove(tenantId);
    return { tenantId };
  }
}
