import { Injectable } from '@nestjs/common';
import type { Entitlements } from '@contracts/billing';
import { SubscriptionsFacade } from '../../../subscriptions/index.js';

/** Reads the plan features and quotas a tenant is entitled to now. */
@Injectable()
export class GetEntitlementsUseCase {
  constructor(private readonly subscriptions: SubscriptionsFacade) {}

  /**
   * Reads the entitlements of the tenant's current plan.
   * @param tenantId Tenant to read.
   * @returns The entitlements of its current plan.
   * @throws BillingError `BILLING.SUBSCRIPTION.NOT_FOUND` if the tenant has no subscription.
   */
  async execute(tenantId: string): Promise<Entitlements> {
    const entitlements = await this.subscriptions.entitlements();
    return {
      tenantId,
      status: entitlements.status,
      features: [...entitlements.features],
      quotas: [...entitlements.quotas],
    };
  }
}
