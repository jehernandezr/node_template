import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { BillingSettings } from '../../billing.settings.ts';
import { LocalPlansFacade } from './application/local-plans.facade.ts';
import { PlansFacade } from './application/plans.facade.ts';
import { SeedPlansUseCase } from './application/seed-plans.use-case.ts';
import { PlanCatalog } from './ports/plan-catalog.ts';
import { PlanQuotaEntity } from './adapters/entities/plan-quota.entity.ts';
import { PlanEntity } from './adapters/entities/plan.entity.ts';
import { TypeOrmPlanCatalog } from './adapters/typeorm-plan-catalog.ts';
import { PlansController } from './handlers/plans.controller.ts';
import { planCatalogMigrations } from './adapters/migrations/index.ts';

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
