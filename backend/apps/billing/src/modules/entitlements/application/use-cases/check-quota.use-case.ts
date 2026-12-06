import { Injectable } from '@nestjs/common';
import {
  SubscriptionStatus,
  type QuotaCheck,
  type UsageMetric,
} from '@contracts/billing';
import { SubscriptionsFacade } from '../../../subscriptions/index.js';
import { PeriodUsage } from '../period-usage.js';

/**
 * Checks whether a tenant may consume more units of a metric in its current period. A metric the plan does not limit
 * has no cap; a suspended or canceled subscription allows no consumption.
 */
@Injectable()
export class CheckQuotaUseCase {
  private static readonly BLOCKED: ReadonlySet<SubscriptionStatus> = new Set([
    SubscriptionStatus.Suspended,
    SubscriptionStatus.Canceled,
  ]);

  constructor(
    private readonly subscriptions: SubscriptionsFacade,
    private readonly usage: PeriodUsage,
  ) {}

  /**
   * Checks the quota before consuming `requested` units.
   * @param tenantId Tenant that consumes.
   * @param metric Metric being consumed.
   * @param requested Units about to be consumed.
   * @returns Whether it is allowed, with the limit and the current usage.
   * @throws BillingError `BILLING.SUBSCRIPTION.NOT_FOUND` if the tenant has no subscription.
   */
  async execute(
    tenantId: string,
    metric: UsageMetric,
    requested = 1,
  ): Promise<QuotaCheck> {
    const current = await this.subscriptions.current();
    const used = PeriodUsage.usedOf(
      await this.usage.levelsOf(tenantId, current),
      metric,
    );
    const limit = current.plan.limitOf(metric) ?? Number.MAX_SAFE_INTEGER;
    return {
      metric,
      limit,
      used,
      allowed:
        !CheckQuotaUseCase.BLOCKED.has(current.subscription.status) &&
        used + requested <= limit,
    };
  }
}
