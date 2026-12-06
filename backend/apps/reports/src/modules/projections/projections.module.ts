import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { BackfillProjectionsUseCase } from './application/backfill-projections.use-case.ts';
import { BackfillProjectionsJob } from './handlers/backfill-projections.job.ts';
import { LocalProjectionsFacade } from './application/local-projections.facade.ts';
import { ProjectFinanceEventsUseCase } from './application/project-finance-events.use-case.ts';
import { ProjectTaskEventsUseCase } from './application/project-task-events.use-case.ts';
import { ProjectionsFacade } from './application/projections.facade.ts';
import { BackfillProgress } from './ports/backfill-progress.ts';
import { FinanceProjection } from './ports/finance-projection.ts';
import { InvoiceHistory } from './ports/invoice-history.ts';
import { ReportTenants } from './ports/report-tenants.ts';
import { TaskHistory } from './ports/task-history.ts';
import { TaskProjection } from './ports/task-projection.ts';
import { BillingServiceInvoiceHistory } from './adapters/billing-service-invoice-history.ts';
import { TypeOrmReportTenants } from './adapters/typeorm-report-tenants.ts';
import { ProjectedDeliveryEntity } from './adapters/entities/projected-delivery.entity.ts';
import { ProjectedInvoiceEntity } from './adapters/entities/projected-invoice.entity.ts';
import { ProjectedTaskEntity } from './adapters/entities/projected-task.entity.ts';
import { ProjectionBackfillEntity } from './adapters/entities/projection-backfill.entity.ts';
import { TypeOrmBackfillProgress } from './adapters/typeorm-backfill-progress.ts';
import { TypeOrmFinanceProjection } from './adapters/typeorm-finance-projection.ts';
import { TypeOrmTaskProjection } from './adapters/typeorm-task-projection.ts';
import { TasksServiceHistory } from './adapters/tasks-service-history.ts';
import { ProjectionsConsumer } from './handlers/projections.consumer.ts';
import { projectionShardMigrations } from './adapters/migrations/index.ts';
import { ProjectionsTenantMoveManifest } from './adapters/projections-tenant-move.manifest.ts';

/** reports' own projections, fed by events and by the backfill from tasks and billing. */
@Module({
  imports: [
    PersistenceModule.forFeature({
      entities: [
        ProjectedTaskEntity,
        ProjectedInvoiceEntity,
        ProjectedDeliveryEntity,
        ProjectionBackfillEntity,
      ],
    }),
  ],
  providers: [
    { provide: TaskProjection, useClass: TypeOrmTaskProjection },
    { provide: FinanceProjection, useClass: TypeOrmFinanceProjection },
    { provide: BackfillProgress, useClass: TypeOrmBackfillProgress },
    { provide: TaskHistory, useClass: TasksServiceHistory },
    { provide: InvoiceHistory, useClass: BillingServiceInvoiceHistory },
    { provide: ReportTenants, useClass: TypeOrmReportTenants },
    ProjectTaskEventsUseCase,
    ProjectFinanceEventsUseCase,
    BackfillProjectionsUseCase,
    BackfillProjectionsJob,
    { provide: ProjectionsFacade, useClass: LocalProjectionsFacade },
    ProjectionsConsumer,
  ],
  exports: [ProjectionsFacade],
})
export class ProjectionsModule {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = projectionShardMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new ProjectionsTenantMoveManifest();
}
