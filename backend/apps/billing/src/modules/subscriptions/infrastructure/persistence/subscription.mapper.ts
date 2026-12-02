import { Money } from '@platform/kernel';
import type { SubscriptionStatus } from '@contracts/billing';
import { BillingPeriod } from '../../domain/billing-period.js';
import { Subscription } from '../../domain/subscription.js';
import { SubscriptionEntity } from './entities/subscription.entity.js';

/** `subscriptions` row and the `Subscription` aggregate, in both directions. Pure utility. */
export class SubscriptionMapper {
  /**
   * Rebuilds a subscription from its row.
   * @param row Stored row.
   * @returns The domain subscription.
   */
  static toDomain(row: SubscriptionEntity): Subscription {
    return Subscription.rehydrate({
      id: row.id,
      planId: row.planId,
      periodPlanId: row.periodPlanId,
      status: row.status as SubscriptionStatus,
      period: BillingPeriod.of(row.periodStart, row.periodEnd),
      prorationMinor: Money.minorUnitsOf(row.prorationMinor),
      ...(row.pastDueSince === null ? {} : { pastDueSince: row.pastDueSince }),
      ...(row.version === undefined ? {} : { version: row.version }),
    });
  }

  /**
   * Turns a subscription into its row.
   * @param subscription Domain subscription.
   * @returns The row to store.
   */
  static toRow(subscription: Subscription): SubscriptionEntity {
    const state = subscription.snapshot();
    return Object.assign(new SubscriptionEntity(), {
      id: state.id,
      planId: state.planId,
      periodPlanId: state.periodPlanId,
      status: state.status,
      periodStart: state.period.start,
      periodEnd: state.period.end,
      prorationMinor: String(state.prorationMinor),
      pastDueSince: state.pastDueSince ?? null,
      ...(state.version === undefined ? {} : { version: state.version }),
    });
  }
}
