import { Injectable } from '@nestjs/common';
import { Clock, IdGenerator, TransactionManager } from '@platform/kernel';
import { BillingSettings } from '../../../billing.settings.ts';
import { PlansFacade } from '../../plans/index.ts';
import { BillingPeriod } from '../domain/billing-period.ts';
import { SubscriptionRepository } from '../ports/subscription.repository.ts';
import { Subscription } from '../domain/subscription.ts';
import type { CurrentSubscription } from './current-subscription.ts';
import { SubscriptionEvents } from './subscription-events.ts';

/**
 * Opens the subscription of a new tenant with the `BILLING_TRIAL_PLAN` plan, on trial for
 * `BILLING_TRIAL_DAYS`. It is idempotent: the signup saga can repeat it.
 */
@Injectable()
export class OpenSubscriptionUseCase {
  constructor(
    private readonly subscriptions: SubscriptionRepository,
    private readonly plans: PlansFacade,
    private readonly events: SubscriptionEvents,
    private readonly transactions: TransactionManager,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly settings: BillingSettings,
  ) {}

  /**
   * Opens the trial subscription of a tenant; if it already exists, returns it unchanged.
   * @param tenantId Tenant whose subscription opens.
   * @returns The current subscription.
   * @throws BillingError `BILLING.PLAN.NOT_AVAILABLE` if the trial plan is not in the catalog.
   */
  execute(tenantId: string): Promise<CurrentSubscription> {
    return this.transactions.runInTransaction(async () => {
      const existing = await this.subscriptions.find();
      if (existing !== undefined) {
        return {
          subscription: existing.snapshot(),
          plan: await this.plans.require(existing.snapshot().planId),
        };
      }
      const plan = await this.plans.requireCode(
        this.settings.values.BILLING_TRIAL_PLAN,
      );
      const subscription = Subscription.open({
        id: this.ids.next().toString(),
        plan: plan.snapshot(),
        today: BillingPeriod.dateOf(this.clock.now()),
        trialDays: this.settings.values.BILLING_TRIAL_DAYS,
      });
      await this.subscriptions.insert(subscription);
      await this.events.planChanged(tenantId, subscription, null, plan);
      return { subscription: subscription.snapshot(), plan };
    });
  }
}
