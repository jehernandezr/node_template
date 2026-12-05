import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { ShardKey } from '@platform/sharding';
import { BackfillProjectionsUseCase } from './application/use-cases/backfill-projections.use-case.js';
import { BackfillProjectionsJob } from './handlers/jobs/backfill-projections.job.js';
import { LocalProjectionsFacade } from './application/local-projections.facade.js';
import { ProjectFinanceEventsUseCase } from './application/use-cases/project-finance-events.use-case.js';
import { ProjectTaskEventsUseCase } from './application/use-cases/project-task-events.use-case.js';
import { ProjectionsFacade } from './application/projections.facade.js';
import { BackfillProgress } from './domain/ports/backfill-progress.js';
import { FinanceProjection } from './domain/ports/finance-projection.js';
import { InvoiceHistory } from './domain/ports/invoice-history.js';
import { ReportTenants } from './domain/ports/report-tenants.js';
import { TaskHistory } from './domain/ports/task-history.js';
import { TaskProjection } from './domain/ports/task-projection.js';
import { BillingServiceInvoiceHistory } from './adapters/internal-api/billing-service-invoice-history.js';
import { DirectoryReportTenants } from './adapters/persistence/directory-report-tenants.js';
import { ProjectedDeliveryEntity } from './adapters/persistence/entities/projected-delivery.entity.js';
import { ProjectedInvoiceEntity } from './adapters/persistence/entities/projected-invoice.entity.js';
import { ProjectedTaskEntity } from './adapters/persistence/entities/projected-task.entity.js';
import { ProjectionBackfillEntity } from './adapters/persistence/entities/projection-backfill.entity.js';
import { TypeOrmBackfillProgress } from './adapters/persistence/typeorm-backfill-progress.js';
import { TypeOrmFinanceProjection } from './adapters/persistence/typeorm-finance-projection.js';
import { TypeOrmTaskProjection } from './adapters/persistence/typeorm-task-projection.js';
import { TasksServiceHistory } from './adapters/internal-api/tasks-service-history.js';
import { ProjectionsConsumer } from './handlers/events/projections.consumer.js';
import { projectionShardMigrations } from './adapters/persistence/migrations/index.js';
import { ProjectionsTenantMoveManifest } from './adapters/persistence/projections-tenant-move.manifest.js';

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
      sharding: { key: ShardKey.Tenant },
    }),
  ],
  providers: [
    { provide: TaskProjection, useClass: TypeOrmTaskProjection },
    { provide: FinanceProjection, useClass: TypeOrmFinanceProjection },
    { provide: BackfillProgress, useClass: TypeOrmBackfillProgress },
    { provide: TaskHistory, useClass: TasksServiceHistory },
    { provide: InvoiceHistory, useClass: BillingServiceInvoiceHistory },
    { provide: ReportTenants, useClass: DirectoryReportTenants },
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
