import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { BillingSettings } from '../../billing.settings.js';
import { LocalPlansFacade } from './application/local-plans.facade.js';
import { PlansFacade } from './application/plans.facade.js';
import { SeedPlansUseCase } from './application/use-cases/seed-plans.use-case.js';
import { PlanCatalog } from './domain/ports/plan-catalog.js';
import { PlanQuotaEntity } from './adapters/persistence/entities/plan-quota.entity.js';
import { PlanEntity } from './adapters/persistence/entities/plan.entity.js';
import { TypeOrmPlanCatalog } from './adapters/persistence/typeorm-plan-catalog.js';
import { PlansController } from './handlers/http/plans.controller.js';
import { planCatalogMigrations } from './adapters/persistence/migrations/index.js';

/** Plan catalog and its seed. */
@Module({
  imports: [
    PersistenceModule.forFeature({
      catalog: true,
      entities: [PlanEntity, PlanQuotaEntity],
    }),
  ],
  controllers: [PlansController],
  providers: [
    { provide: PlanCatalog, useClass: TypeOrmPlanCatalog },
    { provide: PlansFacade, useClass: LocalPlansFacade },
    BillingSettings,
    SeedPlansUseCase,
  ],
  exports: [PlansFacade, SeedPlansUseCase],
})
export class PlansModule {
  /** Catalog migrations of the module, in timestamp order. */
  static readonly catalogMigrations = planCatalogMigrations;
}
