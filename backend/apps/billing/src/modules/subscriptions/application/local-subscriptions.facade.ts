import { Injectable } from '@nestjs/common';
import { BillingErrorCode } from '@contracts/billing';
import { BillingError } from '../../../shared/errors/billing.error.ts';
import { PlansFacade } from '../../plans/index.ts';
import type { Entitlements } from '../domain/entitlements.ts';
import { SubscriptionMaintenance } from '../ports/subscription-maintenance.ts';
import { SubscriptionRepository } from '../ports/subscription.repository.ts';
import { CloseSubscriptionPeriodUseCase } from './close-subscription-period.use-case.ts';
import type {
  ClosedSubscriptionPeriod,
  CurrentSubscription,
} from './current-subscription.ts';
import { EntitlementsOf } from './entitlements-of.ts';
import { OpenSubscriptionUseCase } from './open-subscription.use-case.ts';
import { SubscriptionStanding } from './subscription-standing.ts';
import { SubscriptionsFacade } from './subscriptions.facade.ts';

/** Lets accounts, entitlements and invoices open, read, lock, close and settle the subscription of a tenant on its shard. */
@Injectable()
export class LocalSubscriptionsFacade extends SubscriptionsFacade {
  constructor(
    private readonly subscriptions: SubscriptionRepository,
    private readonly maintenance: SubscriptionMaintenance,
    private readonly plans: PlansFacade,
    private readonly openSubscription: OpenSubscriptionUseCase,
    private readonly closing: CloseSubscriptionPeriodUseCase,
    private readonly standing: SubscriptionStanding,
  ) {
    super();
  }

  override open(tenantId: string): Promise<CurrentSubscription> {
    return this.openSubscription.execute(tenantId);
  }

  override remove(): Promise<boolean> {
    return this.subscriptions.remove();
  }

  override async current(): Promise<CurrentSubscription> {
    const subscription = await this.subscriptions.find();
    if (subscription === undefined) {
      throw new BillingError(BillingErrorCode.SubscriptionNotFound);
    }
    return {
      subscription: subscription.snapshot(),
      plan: await this.plans.require(subscription.snapshot().planId),
    };
  }

  override async entitlements(): Promise<Entitlements> {
    const subscription = await this.subscriptions.find();
    if (subscription === undefined) {
      throw new BillingError(BillingErrorCode.SubscriptionNotFound);
    }
    return EntitlementsOf.subscription(
      subscription,
      await this.plans.require(subscription.snapshot().planId),
    );
  }

  override closePeriod(
    tenantId: string,
    today: string,
  ): Promise<ClosedSubscriptionPeriod | undefined> {
    return this.closing.execute(tenantId, today);
  }

  override dueForClosing(today: string): Promise<readonly string[]> {
    return this.maintenance.dueForClosing(today);
  }

  override markPastDue(tenantId: string): Promise<void> {
    return this.standing.markPastDue(tenantId);
  }

  /**
   * Takes the tenant's subscription with `FOR UPDATE` in the open transaction, on its shard.
   */
  override lock(): Promise<void> {
    return this.subscriptions.lock();
  }

  override settle(tenantId: string): Promise<void> {
    return this.standing.settle(tenantId);
  }
}
