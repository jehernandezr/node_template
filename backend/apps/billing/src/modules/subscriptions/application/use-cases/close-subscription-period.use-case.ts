import { ShardScopes } from '@platform/persistence';
import { Injectable } from '@nestjs/common';
import { TransactionManager } from '@platform/kernel';
import { PlansFacade } from '../../../plans/index.js';
import { SubscriptionRepository } from '../../domain/ports/subscription.repository.js';
import type { ClosedSubscriptionPeriod } from '../current-subscription.js';

/**
 * Moves the subscription to the next period and returns what its invoice must charge. The subscription is locked
 * before it is read, so a concurrent plan change or settlement makes it wait.
 */
@Injectable()
export class CloseSubscriptionPeriodUseCase {
  constructor(
    private readonly subscriptions: SubscriptionRepository,
    private readonly plans: PlansFacade,
    private readonly shard: ShardScopes,
    private readonly transactions: TransactionManager,
  ) {}

  /**
   * Closes the tenant's expired period. Runs inside the invoicing caller's transaction, so that the invoice and the
   * new period go together.
   * @param tenantId Tenant whose period closes.
   * @param today Closing date, `YYYY-MM-DD` in UTC.
   * @returns What the invoice charges, or `undefined` when nothing was due or it was the trial.
   */
  execute(
    tenantId: string,
    today: string,
  ): Promise<ClosedSubscriptionPeriod | undefined> {
    return this.shard.inTenantShard(tenantId, () =>
      this.transactions.runInTransaction(async () => {
        await this.subscriptions.lock();
        const subscription = await this.subscriptions.find();
        if (
          subscription === undefined ||
          !subscription.isDueForClosing(today)
        ) {
          return undefined;
        }
        const plan = await this.plans.require(subscription.snapshot().planId);
        const closed = subscription.closePeriod(plan.snapshot());
        await this.subscriptions.update(subscription);
        if (closed === undefined) {
          return undefined;
        }
        return {
          start: closed.period.start,
          end: closed.period.end,
          plan: await this.plans.require(closed.planId),
          prorationMinor: closed.prorationMinor,
        };
      }),
    );
  }
}
