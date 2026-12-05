import { Injectable } from '@nestjs/common';
import { IdGenerator } from '@platform/kernel';
import { BillingSettings } from '../../../../billing.settings.js';
import { PlanCatalog } from '../../domain/ports/plan-catalog.js';
import type { Plan } from '../../domain/plan.js';

/** Restores the plans of `BILLING_PLAN_CATALOG` by their code. Repeating it duplicates nothing. */
@Injectable()
export class SeedPlansUseCase {
  constructor(
    private readonly catalog: PlanCatalog,
    private readonly ids: IdGenerator,
    private readonly settings: BillingSettings,
  ) {}

  /**
   * Creates or updates the configured plans in the catalog; a deployment step.
   * @returns The stored plans.
   */
  async execute(): Promise<readonly Plan[]> {
    const saved: Plan[] = [];
    for (const plan of this.settings.values.BILLING_PLAN_CATALOG) {
      saved.push(await this.catalog.save(plan, this.ids.next().toString()));
    }
    return saved;
  }
}
