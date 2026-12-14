import { DurationMs } from '@platform/kernel';
import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import {
  BillingErrorCode,
  BillingLimits,
  Currency,
  InvoiceStatus,
  SubscriptionStatus,
  UsageMetric,
  type InvoiceSummary,
} from '@contracts/billing';
import { InvoicesFacade } from '../../../invoices/index.ts';
import { CatalogPlans } from '../../../../__tests__/utils/catalog-plans.ts';
import { SubscriptionsHarness } from '../../../../__tests__/utils/subscriptions-harness.ts';
import { PeriodUsage } from '../period-usage.ts';
import { CheckQuotaUseCase } from '../check-quota.use-case.ts';
import { GetEntitlementsUseCase } from '../get-entitlements.use-case.ts';
import { GetUsageOverviewUseCase } from '../get-usage-overview.use-case.ts';
import { SummarizeUsageUseCase } from '../summarize-usage.use-case.ts';

const ids = new SequentialIdGenerator();

const TENANT = SubscriptionsHarness.TENANT;

const OPEN_INVOICE: InvoiceSummary = {
  id: ids.next().toString(),
  number: 'INV-1',
  period: { start: '2026-11-01', end: '2026-12-01' },
  status: InvoiceStatus.Issued,
  currency: Currency.Cop,
  total: { amountMinor: 12_000_000, currency: Currency.Cop },
};

/** Invoices whose open ones are fixed, recording the limit asked for. */
class OpenInvoices extends InvoicesFacade {
  limit: number | null = null;

  override async hasInvoices(): Promise<boolean> {
    return true;
  }

  override async open(limit: number): Promise<InvoiceSummary[]> {
    this.limit = limit;
    return [OPEN_INVOICE];
  }
}

class EntitlementsHarness extends SubscriptionsHarness {
  checkQuota(): CheckQuotaUseCase {
    return new CheckQuotaUseCase(this.facade(), new PeriodUsage(this.usage));
  }

  entitlements(): GetEntitlementsUseCase {
    return new GetEntitlementsUseCase(this.facade());
  }

  overview(): GetUsageOverviewUseCase {
    return new GetUsageOverviewUseCase(
      this.facade(),
      new PeriodUsage(this.usage),
    );
  }

  summary(invoices: InvoicesFacade): SummarizeUsageUseCase {
    return new SummarizeUsageUseCase(this.facade(), this.overview(), invoices);
  }

  async suspend(): Promise<void> {
    const subscription = this.subscriptions.current();
    subscription?.markPastDue(this.clock.now());
    subscription?.suspendIfOverdue(
      new Date(this.clock.now().getTime() + 8 * DurationMs.Day),
      7,
    );
    if (subscription !== undefined) {
      await this.subscriptions.update(subscription);
    }
  }
}

describe('entitlement reads', () => {
  it('allows consuming within the plan limit and refuses what goes past it', async () => {
    const harness = new EntitlementsHarness();
    await harness.seedActive(CatalogPlans.BASIC);
    harness.usage.levelsOfPeriod = [{ metric: UsageMetric.Users, used: 4 }];

    await expect(
      harness.checkQuota().execute(TENANT, UsageMetric.Users),
    ).resolves.toEqual({
      metric: UsageMetric.Users,
      limit: 5,
      used: 4,
      allowed: true,
    });
    await expect(
      harness.checkQuota().execute(TENANT, UsageMetric.Users, 2),
    ).resolves.toMatchObject({ allowed: false });
  });

  it('puts no cap on a metric the plan does not limit', async () => {
    const harness = new EntitlementsHarness();
    await harness.seedActive(CatalogPlans.BASIC);
    harness.usage.levelsOfPeriod = [
      { metric: UsageMetric.ApiCalls, used: 1_000_000 },
    ];

    await expect(
      harness.checkQuota().execute(TENANT, UsageMetric.ApiCalls, 500),
    ).resolves.toMatchObject({
      limit: Number.MAX_SAFE_INTEGER,
      allowed: true,
    });
  });

  it('allows no consumption to a suspended tenant and takes its features away', async () => {
    const harness = new EntitlementsHarness();
    await harness.seedActive(CatalogPlans.BASIC);
    await harness.suspend();

    await expect(
      harness.checkQuota().execute(TENANT, UsageMetric.Users),
    ).resolves.toMatchObject({ used: 0, allowed: false });
    await expect(harness.entitlements().execute(TENANT)).resolves.toEqual({
      tenantId: TENANT,
      status: SubscriptionStatus.Suspended,
      features: [],
      quotas: [{ metric: UsageMetric.Users, limit: 5 }],
    });
  });

  it('shows the usage of the period against every quota of the plan', async () => {
    const harness = new EntitlementsHarness();
    await harness.seedActive(CatalogPlans.PRO);
    harness.usage.levelsOfPeriod = [{ metric: UsageMetric.Users, used: 12 }];

    await expect(harness.overview().execute(TENANT)).resolves.toEqual({
      items: [{ metric: UsageMetric.Users, limit: 50, used: 12 }],
    });
  });

  it('summarizes the subscription, the usage of the period and the open invoices', async () => {
    const harness = new EntitlementsHarness();
    await harness.seedActive(CatalogPlans.PRO);
    harness.usage.levelsOfPeriod = [{ metric: UsageMetric.Users, used: 12 }];
    const invoices = new OpenInvoices();

    const summary = await harness.summary(invoices).execute(TENANT);

    expect(summary).toMatchObject({
      tenantId: TENANT,
      subscription: { status: SubscriptionStatus.Active },
      usage: [{ metric: UsageMetric.Users, limit: 50, used: 12 }],
      openInvoices: [OPEN_INVOICE],
    });
    expect(invoices.limit).toBe(BillingLimits.maxOpenInvoicesInSummary);
  });

  it('reports a tenant without a subscription', async () => {
    const harness = new EntitlementsHarness();

    await expect(harness.entitlements().execute(TENANT)).rejects.toMatchObject({
      code: BillingErrorCode.SubscriptionNotFound,
    });
  });
});
