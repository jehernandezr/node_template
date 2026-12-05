import { Injectable } from '@nestjs/common';
import { IdGenerator } from '@platform/kernel';
import { PlanCatalog } from '../../domain/ports/plan-catalog.js';
import type { Plan } from '../../domain/plan.js';
import { SEED_PLANS } from './seed-plans.constants.js';

/** Restores the seed plans by their code. Repeating it duplicates nothing. */
@Injectable()
export class SeedPlansUseCase {
  constructor(
    private readonly catalog: PlanCatalog,
    private readonly ids: IdGenerator,
  ) {}

  /**
   * Creates or updates the configured plans in the catalog; a deployment step.
   * @returns The stored plans.
   */
  async execute(): Promise<readonly Plan[]> {
    const saved: Plan[] = [];
    for (const plan of SEED_PLANS) {
      saved.push(await this.catalog.save(plan, this.ids.next().toString()));
    }
    return saved;
  }
}
