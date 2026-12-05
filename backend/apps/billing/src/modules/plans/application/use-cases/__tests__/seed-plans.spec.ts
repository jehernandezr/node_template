import {
  ConfigLoader,
  ConfigRegistry,
  RegistryAppConfig,
} from '@platform/config';
import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { BillingSettings } from '../../../../../billing.settings.js';
import { DemoPlanCatalog } from '../../../../../__tests__/utils/demo-plan-catalog.js';
import { InMemoryPlanCatalog } from '../../../__tests__/utils/index.js';
import { SeedPlansUseCase } from '../seed-plans.use-case.js';

describe('SeedPlansUseCase', () => {
  const PLANS = DemoPlanCatalog.PLANS;

  const seedWith = (
    catalog: InMemoryPlanCatalog,
    ids = new SequentialIdGenerator(),
    plans = PLANS,
  ): SeedPlansUseCase => {
    const registry = new ConfigRegistry();
    registry.setRoot({ BILLING_PLAN_CATALOG: plans });
    return new SeedPlansUseCase(
      catalog,
      ids,
      new BillingSettings(
        new RegistryAppConfig(new ConfigLoader({}), registry),
      ),
    );
  };

  it('stores every plan of the configured catalog', async () => {
    const catalog = new InMemoryPlanCatalog();

    const saved = await seedWith(catalog).execute();

    expect(saved.map((plan) => plan.snapshot().code)).toEqual(
      PLANS.map((plan) => plan.code),
    );
    await expect(catalog.available()).resolves.toHaveLength(PLANS.length);
  });

  it('stores nothing when no catalog is configured', async () => {
    const catalog = new InMemoryPlanCatalog();

    await seedWith(catalog, new SequentialIdGenerator(), []).execute();

    await expect(catalog.available()).resolves.toHaveLength(0);
  });

  it('keeps the id of each plan when a deployment seeds again, so no plan is duplicated', async () => {
    const catalog = new InMemoryPlanCatalog();
    const ids = new SequentialIdGenerator();
    const first = await seedWith(catalog, ids).execute();

    const second = await seedWith(catalog, ids).execute();

    expect(second.map((plan) => plan.id)).toEqual(first.map((plan) => plan.id));
    await expect(catalog.available()).resolves.toHaveLength(PLANS.length);
  });

  it('restores the configured prices of plans that were edited in the catalog', async () => {
    const catalog = new InMemoryPlanCatalog();
    const ids = new SequentialIdGenerator();
    for (const plan of PLANS) {
      await catalog.save({ ...plan, priceMinor: 1 }, ids.next().toString());
    }

    await seedWith(catalog, ids).execute();

    const stored = await catalog.available();
    expect(stored.map((plan) => plan.snapshot().priceMinor)).toEqual(
      PLANS.map((plan) => plan.priceMinor),
    );
  });
});
