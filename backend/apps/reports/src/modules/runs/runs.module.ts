import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { CreateRunUseCase } from './application/create-run.use-case.ts';
import { EraseRequesterUseCase } from './application/erase-requester.use-case.ts';
import { PurgeErasedRequestersUseCase } from './application/purge-erased-requesters.use-case.ts';
import { RestoreRequesterUseCase } from './application/restore-requester.use-case.ts';
import { ExecuteRunUseCase } from './application/execute-run.use-case.ts';
import { ExpireRunsUseCase } from './application/expire-runs.use-case.ts';
import { ExpireRunsJob } from './handlers/expire-runs.job.ts';
import { PurgeErasedRequestersJob } from './handlers/purge-erased-requesters.job.ts';
import { DownloadRunUseCase } from './application/download-run.use-case.ts';
import { GetRunUseCase } from './application/get-run.use-case.ts';
import { ListRunsUseCase } from './application/list-runs.use-case.ts';
import { ReportEntitlements } from './ports/report-entitlements.ts';
import { ReportResultStore } from './ports/report-result-store.ts';
import { ReportRunMaintenance } from './ports/report-run-maintenance.ts';
import { ReportRunRepository } from './ports/report-run.repository.ts';
import { GrantReportEntitlements } from './adapters/grant-report-entitlements.ts';
import { ReportResultStoreSelector } from './adapters/report-result-store-selector.ts';
import { ReportRunEntity } from './adapters/entities/report-run.entity.ts';
import { TypeOrmReportRunMaintenance } from './adapters/typeorm-report-run-maintenance.ts';
import { RowReportResultStore } from './adapters/row-report-result-store.ts';
import { TypeOrmReportRunRepository } from './adapters/typeorm-report-run.repository.ts';
import { RunsConsumer } from './handlers/runs.consumer.ts';
import { RunsController } from './handlers/runs.controller.ts';
import { RunsInternalHandler } from './handlers/runs.internal.ts';
import { ReportsSettings } from '../../reports.settings.ts';
import { CatalogModule } from '../catalog/catalog.module.ts';
import { runShardMigrations } from './adapters/migrations/index.ts';
import { RunsTenantMoveManifest } from './adapters/runs-tenant-move.manifest.ts';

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
