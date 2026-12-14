import { DurationMs } from '@platform/kernel';
import { SubscriptionStatus } from '@contracts/billing';
import { CatalogPlans } from '../../../../__tests__/utils/catalog-plans.ts';
import { SubscriptionsHarness } from '../../../../__tests__/utils/subscriptions-harness.ts';

const TENANT = SubscriptionsHarness.TENANT;

describe('CloseSubscriptionPeriodUseCase', () => {
  it('moves an active subscription to its next period and returns what the invoice of the closed one charges', async () => {
    const harness = new SubscriptionsHarness();
    await harness.seedActive(CatalogPlans.BASIC);

    const closed = await harness
      .closing()
      .execute(TENANT, SubscriptionsHarness.period(1).start);

    expect(closed).toMatchObject({
      start: SubscriptionsHarness.period(0).start,
      end: SubscriptionsHarness.period(0).end,
      prorationMinor: 0,
    });
    expect(closed?.plan.id).toBe(CatalogPlans.BASIC.id);
    expect(harness.subscriptions.current()?.snapshot().period).toMatchObject({
      start: SubscriptionsHarness.period(1).start,
    });
  });

  it('locks the subscription before it reads it, so a concurrent settlement makes it wait instead of fail', async () => {
    const harness = new SubscriptionsHarness();
    await harness.seedActive(CatalogPlans.BASIC);

    await harness
      .closing()
      .execute(TENANT, SubscriptionsHarness.period(1).start);

    expect(harness.subscriptions.locks).toBe(1);
    expect(harness.subscriptions.unlockedReads).toBe(0);
  });

  it('closes a period once: the same day again finds nothing due, so it is never invoiced twice', async () => {
    const harness = new SubscriptionsHarness();
    await harness.seedActive();
    await harness
      .closing()
      .execute(TENANT, SubscriptionsHarness.period(1).start);

    await expect(
      harness.closing().execute(TENANT, SubscriptionsHarness.period(1).start),
    ).resolves.toBeNull();
  });

  it('leaves a period that has not ended yet untouched', async () => {
    const harness = new SubscriptionsHarness();
    await harness.seedActive();

    await expect(
      harness.closing().execute(TENANT, SubscriptionsHarness.period(0).end),
    ).resolves.toBeNull();
    expect(harness.subscriptions.current()?.snapshot().period).toMatchObject({
      start: SubscriptionsHarness.period(0).start,
    });
  });

  it('activates an ending trial without anything to invoice', async () => {
    const harness = new SubscriptionsHarness();
    await harness.open().execute(TENANT);

    const closed = await harness
      .closing()
      .execute(
        TENANT,
        SubscriptionsHarness.day(
          SubscriptionsHarness.period(0).start,
          SubscriptionsHarness.TRIAL_DAYS + 1,
        ),
      );

    expect(closed).toBeNull();
    expect(harness.subscriptions.current()?.snapshot().status).toBe(
      SubscriptionStatus.Active,
    );
  });

  it('does not close the period of a suspended subscription', async () => {
    const harness = new SubscriptionsHarness();
    await harness.seedActive();
    const suspended = harness.subscriptions.current();
    suspended?.markPastDue(harness.clock.now());
    suspended?.suspendIfOverdue(
      new Date(harness.clock.now().getTime() + 60 * DurationMs.Day),
      7,
    );
    if (suspended !== undefined) {
      await harness.subscriptions.update(suspended);
    }
    expect(harness.subscriptions.current()?.snapshot().status).toBe(
      SubscriptionStatus.Suspended,
    );

    await expect(
      harness.closing().execute(TENANT, SubscriptionsHarness.period(1).start),
    ).resolves.toBeNull();
  });

  it('finds nothing to close for a tenant without a subscription', async () => {
    const harness = new SubscriptionsHarness();

    await expect(
      harness.closing().execute(TENANT, SubscriptionsHarness.period(1).start),
    ).resolves.toBeNull();
  });
});
