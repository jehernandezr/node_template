import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { CreateRunUseCase } from './application/create-run.use-case.js';
import { EraseRequesterUseCase } from './application/erase-requester.use-case.js';
import { PurgeErasedRequestersUseCase } from './application/purge-erased-requesters.use-case.js';
import { RestoreRequesterUseCase } from './application/restore-requester.use-case.js';
import { ExecuteRunUseCase } from './application/execute-run.use-case.js';
import { ExpireRunsUseCase } from './application/expire-runs.use-case.js';
import { ExpireRunsJob } from './handlers/expire-runs.job.js';
import { PurgeErasedRequestersJob } from './handlers/purge-erased-requesters.job.js';
import { DownloadRunUseCase } from './application/download-run.use-case.js';
import { GetRunUseCase } from './application/get-run.use-case.js';
import { ListRunsUseCase } from './application/list-runs.use-case.js';
import { ReportEntitlements } from './ports/report-entitlements.js';
import { ReportResultStore } from './ports/report-result-store.js';
import { ReportRunMaintenance } from './ports/report-run-maintenance.js';
import { ReportRunRepository } from './ports/report-run.repository.js';
import { GrantReportEntitlements } from './adapters/grant-report-entitlements.js';
import { ReportResultStoreSelector } from './adapters/report-result-store-selector.js';
import { ReportRunEntity } from './adapters/entities/report-run.entity.js';
import { TypeOrmReportRunMaintenance } from './adapters/typeorm-report-run-maintenance.js';
import { RowReportResultStore } from './adapters/row-report-result-store.js';
import { TypeOrmReportRunRepository } from './adapters/typeorm-report-run.repository.js';
import { RunsConsumer } from './handlers/runs.consumer.js';
import { RunsController } from './handlers/runs.controller.js';
import { RunsInternalHandler } from './handlers/runs.internal.js';
import { ReportsSettings } from '../../reports.settings.js';
import { CatalogModule } from '../catalog/catalog.module.js';
import { runShardMigrations } from './adapters/migrations/index.js';
import { RunsTenantMoveManifest } from './adapters/runs-tenant-move.manifest.js';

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
