import { Injectable } from '@nestjs/common';
import type { BillingAccountResult } from '@contracts/billing';
import { SubscriptionsFacade } from '../../../subscriptions/index.js';

/** Opens the billing account of a new tenant at signup: its trial subscription. */
@Injectable()
export class OpenBillingAccountUseCase {
  constructor(private readonly subscriptions: SubscriptionsFacade) {}

  /**
   * Opens the billing account of a new tenant: its trial subscription.
   * @param tenantId Tenant whose account opens.
   * @returns The opened account with its subscription.
   * @throws BillingError `BILLING.PLAN.NOT_AVAILABLE` if the trial plan is not in the catalog.
   */
  async execute(tenantId: string): Promise<BillingAccountResult> {
    const { subscription } = await this.subscriptions.open(tenantId);
    return {
      tenantId,
      subscriptionId: subscription.id,
      status: subscription.status,
    };
  }
}
