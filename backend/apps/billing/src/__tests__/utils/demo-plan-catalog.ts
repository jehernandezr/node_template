import { Currency, PlanPeriodicity, UsageMetric } from '@contracts/billing';
import { PlanFeature } from '@contracts/identity';
import type { PlanState } from '../../modules/plans/domain/plan.ts';

/** The template's demo catalog, as a deployment passes it to billing in `BILLING_PLAN_CATALOG`. */
export class DemoPlanCatalog {
  static readonly TRIAL_PLAN = 'inicio';

  static readonly PLANS: readonly Omit<PlanState, 'id'>[] = [
    {
      code: DemoPlanCatalog.TRIAL_PLAN,
      name: 'Inicio',
      priceMinor: 49_900,
      currency: Currency.Cop,
      periodicity: PlanPeriodicity.Monthly,
      quotas: [
        { metric: UsageMetric.Users, limit: 5 },
        { metric: UsageMetric.ApiCalls, limit: 10_000 },
      ],
      features: [PlanFeature.Billing],
    },
    {
      code: 'pro',
      name: 'Pro',
      priceMinor: 189_000,
      currency: Currency.Cop,
      periodicity: PlanPeriodicity.Monthly,
      quotas: [
        { metric: UsageMetric.Users, limit: 25 },
        { metric: UsageMetric.ApiCalls, limit: 100_000 },
        { metric: UsageMetric.StorageGb, limit: 50 },
      ],
      features: [
        PlanFeature.Billing,
        PlanFeature.Webhooks,
        PlanFeature.AdvancedReports,
      ],
    },
    {
      code: 'empresa',
      name: 'Empresa',
      priceMinor: 110_000,
      currency: Currency.Usd,
      periodicity: PlanPeriodicity.Annual,
      quotas: [
        { metric: UsageMetric.Users, limit: 200 },
        { metric: UsageMetric.ApiCalls, limit: 1_000_000 },
        { metric: UsageMetric.StorageGb, limit: 500 },
      ],
      features: Object.values(PlanFeature),
    },
  ];

  /**
   * The billing variables that select this catalog.
   * @returns `BILLING_PLAN_CATALOG` and `BILLING_TRIAL_PLAN`.
   */
  static environment(): Record<string, string> {
    return {
      BILLING_PLAN_CATALOG: JSON.stringify(DemoPlanCatalog.PLANS),
      BILLING_TRIAL_PLAN: DemoPlanCatalog.TRIAL_PLAN,
    };
  }
}
