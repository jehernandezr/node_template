import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { Currency, PlanPeriodicity, UsageMetric } from '@contracts/billing';
import { Plan, type PlanState } from '../plan.ts';

const ids = new SequentialIdGenerator();

const plan = (state: Partial<PlanState> = {}): Plan =>
  Plan.of({
    id: ids.next().toString(),
    code: 'pro',
    name: 'Pro',
    priceMinor: 189_000,
    currency: Currency.Cop,
    periodicity: PlanPeriodicity.Monthly,
    quotas: [{ metric: UsageMetric.Users, limit: 25 }],
    features: [],
    ...state,
  });

describe('Plan', () => {
  it('knows the limit of the metrics it limits and none of the others', () => {
    expect(plan().limitOf(UsageMetric.Users)).toBe(25);
    expect(plan().limitOf(UsageMetric.StorageGb)).toBeNull();
  });
});
