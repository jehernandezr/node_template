import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { CreateRunUseCase } from './application/use-cases/create-run.use-case.js';
import { EraseRequesterUseCase } from './application/use-cases/erase-requester.use-case.js';
import { PurgeErasedRequestersUseCase } from './application/use-cases/purge-erased-requesters.use-case.js';
import { RestoreRequesterUseCase } from './application/use-cases/restore-requester.use-case.js';
import { ExecuteRunUseCase } from './application/use-cases/execute-run.use-case.js';
import { ExpireRunsUseCase } from './application/use-cases/expire-runs.use-case.js';
import { ExpireRunsJob } from './handlers/expire-runs.job.js';
import { PurgeErasedRequestersJob } from './handlers/purge-erased-requesters.job.js';
import { DownloadRunUseCase } from './application/use-cases/download-run.use-case.js';
import { GetRunUseCase } from './application/use-cases/get-run.use-case.js';
import { ListRunsUseCase } from './application/use-cases/list-runs.use-case.js';
import { ReportEntitlements } from './domain/ports/report-entitlements.js';
import { ReportResultStore } from './domain/ports/report-result-store.js';
import { ReportRunMaintenance } from './domain/ports/report-run-maintenance.js';
import { ReportRunRepository } from './domain/ports/report-run.repository.js';
import { GrantReportEntitlements } from './adapters/auth/grant-report-entitlements.js';
import { ReportResultStoreSelector } from './adapters/report-result-store-selector.js';
import { ReportRunEntity } from './adapters/persistence/entities/report-run.entity.js';
import { TypeOrmReportRunMaintenance } from './adapters/persistence/typeorm-report-run-maintenance.js';
import { RowReportResultStore } from './adapters/persistence/row-report-result-store.js';
import { TypeOrmReportRunRepository } from './adapters/persistence/typeorm-report-run.repository.js';
import { RunsConsumer } from './handlers/runs.consumer.js';
import { RunsController } from './handlers/runs.controller.js';
import { RunsInternalHandler } from './handlers/runs.internal.js';
import { ReportsSettings } from '../../reports.settings.js';
import { CatalogModule } from '../catalog/catalog.module.js';
import { runShardMigrations } from './adapters/persistence/migrations/index.js';
import { RunsTenantMoveManifest } from './adapters/persistence/runs-tenant-move.manifest.js';

/** Report runs: creation, computation in the worker, query, download, expiration and user deletion. */
@Module({
  imports: [
    CatalogModule,
    PersistenceModule.forFeature({
      entities: [ReportRunEntity],
    }),
  ],
  controllers: [RunsController],
  providers: [
    ReportsSettings,
    { provide: ReportRunRepository, useClass: TypeOrmReportRunRepository },
    { provide: ReportRunMaintenance, useClass: TypeOrmReportRunMaintenance },
    RowReportResultStore,
    {
      provide: ReportResultStore,
      useFactory: (
        settings: ReportsSettings,
        row: RowReportResultStore,
      ): ReportResultStore =>
        new ReportResultStoreSelector(row).select(
          settings.values.REPORTS_RESULT_STORE,
        ),
      inject: [ReportsSettings, RowReportResultStore],
    },
    { provide: ReportEntitlements, useClass: GrantReportEntitlements },
    CreateRunUseCase,
    ExecuteRunUseCase,
    ListRunsUseCase,
    GetRunUseCase,
    DownloadRunUseCase,
    ExpireRunsUseCase,
    ExpireRunsJob,
    EraseRequesterUseCase,
    RestoreRequesterUseCase,
    PurgeErasedRequestersUseCase,
    PurgeErasedRequestersJob,
    RunsConsumer,
    RunsInternalHandler,
  ],
})
export class RunsModule {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = runShardMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new RunsTenantMoveManifest();
}
