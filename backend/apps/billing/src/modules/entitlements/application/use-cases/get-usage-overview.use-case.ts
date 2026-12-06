import { Injectable } from '@nestjs/common';
import type { UsageOverview } from '@contracts/billing';
import { SubscriptionsFacade } from '../../../subscriptions/index.js';
import { PeriodUsage } from '../period-usage.js';

/** Reads the usage of a tenant's current period against the limits of its plan. */
@Injectable()
export class GetUsageOverviewUseCase {
  constructor(
    private readonly subscriptions: SubscriptionsFacade,
    private readonly usage: PeriodUsage,
  ) {}

  /**
   * Reads the usage of each quota of the plan.
   * @param tenantId Tenant to read.
   * @returns The usage of each metric with its limit.
   * @throws BillingError `BILLING.SUBSCRIPTION.NOT_FOUND` if the tenant has no subscription.
   */
  async execute(tenantId: string): Promise<UsageOverview> {
    const current = await this.subscriptions.current();
    const levels = await this.usage.levelsOf(tenantId, current);
    return {
      items: current.plan.snapshot().quotas.map((quota) => ({
        metric: quota.metric,
        limit: quota.limit,
        used: PeriodUsage.usedOf(levels, quota.metric),
      })),
    };
  }
}
