import { PlanPeriodicity } from '@contracts/billing';
import {
  ConfigLoader,
  ConfigRegistry,
  RegistryAppConfig,
} from '@platform/config';
import {
  FixedClock,
  InMemoryTransactionManager,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { RecordingMessageBus } from '@platform/messaging/test-utils';
import { BillingSettings } from '../../billing.settings.ts';
import { BillingPeriod } from '../../modules/subscriptions/domain/billing-period.ts';
import { Subscription } from '../../modules/subscriptions/domain/subscription.ts';
import { ChangePlanUseCase } from '../../modules/subscriptions/application/change-plan.use-case.ts';
import { CloseSubscriptionPeriodUseCase } from '../../modules/subscriptions/application/close-subscription-period.use-case.ts';
import { LocalSubscriptionsFacade } from '../../modules/subscriptions/application/local-subscriptions.facade.ts';
import { OpenSubscriptionUseCase } from '../../modules/subscriptions/application/open-subscription.use-case.ts';
import { SubscriptionEvents } from '../../modules/subscriptions/application/subscription-events.ts';
import { SubscriptionStanding } from '../../modules/subscriptions/application/subscription-standing.ts';
import { CatalogPlans } from './catalog-plans.ts';
import { FixedUsage } from './fixed-usage.ts';
import { InMemorySubscriptions } from './in-memory-subscriptions.ts';
import { SingleTenantMaintenance } from './single-tenant-maintenance.ts';

/** The subscription use cases of one tenant over doubles: a fixed clock, a plan catalog and a recording bus. */
export class SubscriptionsHarness {
  private static readonly ids = new SequentialIdGenerator();
  static readonly TENANT = SubscriptionsHarness.ids.next().toString();
  static readonly SUBSCRIPTION_ID = SubscriptionsHarness.ids.next().toString();
  static readonly TRIAL_DAYS = 14;
  static readonly GRACE_DAYS = 7;
  static readonly INVOICE_SERIES = 'FAC';

  readonly clock = new FixedClock();
  readonly subscriptions = new InMemorySubscriptions();
  readonly plans = new CatalogPlans();
  readonly usage = new FixedUsage();
  readonly transactions = new InMemoryTransactionManager();
  readonly bus = new RecordingMessageBus(this.transactions);
  private readonly events = new SubscriptionEvents(this.bus, this.clock);
  readonly settings: BillingSettings;

  /**
   * A monthly period of a subscription opened on the day the harness clock starts.
   * @param index Which period, from 0 for the first.
   * @returns The period.
   */
  static period(index: number): BillingPeriod {
    let period = BillingPeriod.starting(
      BillingPeriod.dateOf(new FixedClock().now()),
      PlanPeriodicity.Monthly,
    );
    for (let step = 0; step < index; step += 1) {
      period = period.next(PlanPeriodicity.Monthly);
    }
    return period;
  }

  /**
   * A calendar day counted from another.
   * @param from First day, `YYYY-MM-DD`.
   * @param days Days after it.
   * @returns The day, `YYYY-MM-DD`.
   */
  static day(from: string, days: number): string {
    return BillingPeriod.ofDays(from, days + 1).end;
  }

  constructor() {
    const registry = new ConfigRegistry();
    registry.setRoot({
      BILLING_TRIAL_DAYS: SubscriptionsHarness.TRIAL_DAYS,
      BILLING_GRACE_DAYS: SubscriptionsHarness.GRACE_DAYS,
      BILLING_TRIAL_PLAN: CatalogPlans.TRIAL.code,
      BILLING_INVOICE_SERIES: SubscriptionsHarness.INVOICE_SERIES,
    });
    this.settings = new BillingSettings(
      new RegistryAppConfig(new ConfigLoader({}), registry),
    );
  }

  /** The use case that opens the trial subscription. */
  open(): OpenSubscriptionUseCase {
    return new OpenSubscriptionUseCase(
      this.subscriptions,
      this.plans,
      this.events,
      this.transactions,
      new SequentialIdGenerator(),
      this.clock,
      this.settings,
    );
  }

  /** The use case that changes the plan. */
  changePlan(): ChangePlanUseCase {
    return new ChangePlanUseCase(
      this.subscriptions,
      this.plans,
      this.usage,
      this.events,
      this.transactions,
      this.clock,
    );
  }

  /** The use case that moves the subscription through past due, suspended and active. */
  standing(): SubscriptionStanding {
    return new SubscriptionStanding(
      this.subscriptions,
      this.plans,
      this.events,
      this.transactions,
      this.clock,
      this.settings,
    );
  }

  /** The use case that closes an expired period. */
  closing(): CloseSubscriptionPeriodUseCase {
    return new CloseSubscriptionPeriodUseCase(
      this.subscriptions,
      this.plans,
      this.transactions,
    );
  }

  /** The subscriptions module as the other billing modules see it, over the same doubles. */
  facade(): LocalSubscriptionsFacade {
    return new LocalSubscriptionsFacade(
      this.subscriptions,
      new SingleTenantMaintenance(
        SubscriptionsHarness.TENANT,
        this.subscriptions,
      ),
      this.plans,
      this.open(),
      this.closing(),
      this.standing(),
    );
  }

  /** Stores a subscription to `plan` that is already active with its first period starting on `today`. */
  async seedActive(
    plan = CatalogPlans.BASIC,
    today = BillingPeriod.dateOf(this.clock.now()),
  ): Promise<void> {
    await this.subscriptions.insert(
      Subscription.open({
        id: SubscriptionsHarness.SUBSCRIPTION_ID,
        plan,
        today,
        trialDays: 0,
      }),
    );
  }
}
