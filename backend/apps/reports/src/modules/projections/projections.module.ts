import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { BackfillProjectionsUseCase } from './application/backfill-projections.use-case.js';
import { BackfillProjectionsJob } from './handlers/backfill-projections.job.js';
import { LocalProjectionsFacade } from './application/local-projections.facade.js';
import { ProjectFinanceEventsUseCase } from './application/project-finance-events.use-case.js';
import { ProjectTaskEventsUseCase } from './application/project-task-events.use-case.js';
import { ProjectionsFacade } from './application/projections.facade.js';
import { BackfillProgress } from './ports/backfill-progress.js';
import { FinanceProjection } from './ports/finance-projection.js';
import { InvoiceHistory } from './ports/invoice-history.js';
import { ReportTenants } from './ports/report-tenants.js';
import { TaskHistory } from './ports/task-history.js';
import { TaskProjection } from './ports/task-projection.js';
import { BillingServiceInvoiceHistory } from './adapters/billing-service-invoice-history.js';
import { TypeOrmReportTenants } from './adapters/typeorm-report-tenants.js';
import { ProjectedDeliveryEntity } from './adapters/entities/projected-delivery.entity.js';
import { ProjectedInvoiceEntity } from './adapters/entities/projected-invoice.entity.js';
import { ProjectedTaskEntity } from './adapters/entities/projected-task.entity.js';
import { ProjectionBackfillEntity } from './adapters/entities/projection-backfill.entity.js';
import { TypeOrmBackfillProgress } from './adapters/typeorm-backfill-progress.js';
import { TypeOrmFinanceProjection } from './adapters/typeorm-finance-projection.js';
import { TypeOrmTaskProjection } from './adapters/typeorm-task-projection.js';
import { TasksServiceHistory } from './adapters/tasks-service-history.js';
import { ProjectionsConsumer } from './handlers/projections.consumer.js';
import { projectionShardMigrations } from './adapters/migrations/index.js';
import { ProjectionsTenantMoveManifest } from './adapters/projections-tenant-move.manifest.js';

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
