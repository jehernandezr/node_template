import { Injectable } from '@nestjs/common';
import type { UsageMetric } from '@contracts/billing';
import type { CurrentSubscription } from '../../subscriptions/index.js';
import { UsageFacade, type UsageLevel } from '../../usage/index.js';

/** How much a tenant has used in the period of its current subscription. */
@Injectable()
export class PeriodUsage {
  constructor(private readonly usage: UsageFacade) {}

  /**
   * Reads the usage levels of the current subscription period.
   * @param tenantId Tenant to read.
   * @param current Current subscription of the tenant, whose period bounds the read.
   * @returns The used units of each metric in the period.
   */
  levelsOf(
    tenantId: string,
    current: CurrentSubscription,
  ): Promise<readonly UsageLevel[]> {
    return this.usage.levels(
      tenantId,
      current.subscription.period.start,
      current.subscription.period.end,
    );
  }

  /**
   * Picks the used units of a metric, zero when the period has none.
   * @param levels Usage levels of the period.
   * @param metric Metric to pick.
   * @returns The used units.
   */
  static usedOf(levels: readonly UsageLevel[], metric: UsageMetric): number {
    return levels.find((level) => level.metric === metric)?.used ?? 0;
  }
}
