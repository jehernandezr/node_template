import { Module } from '@nestjs/common';
import { ValkeyUsageCounterStore } from '@platform/adapters-valkey';
import { ValkeyMeteringModule } from '@platform/adapters-valkey/nest';
import {
  reportsContract,
  ReportsTenantDirectoryDescribeCall,
  ReportsTenantSagasCall,
  ReportsTenantDirectoryCalls,
  ReportsTenantMoveCalls,
} from '@contracts/reports';
import { HttpModule } from '@platform/http/nest';
import { MeteringModule } from '@platform/metering/nest';
import { RemoteIdentityAuthModule } from '@platform/service/nest';
import {
  TenantDirectoryDescribeModule,
  TenantDirectoryModule,
  TenantMoveModule,
} from '@platform/tenant-move/nest';
import { TenantSagasModule } from '@platform/saga/nest';
import { REPORTS_ERROR_CATALOGS } from './shared/constants/reports-error-catalogs.constants.ts';
import { CatalogModule } from './modules/catalog/catalog.module.ts';
import { ProjectionsModule } from './modules/projections/projections.module.ts';
import { RunsModule } from './modules/runs/runs.module.ts';
// generated:modules:imports

/** Root module of reports: the catalog, the projections of other services' events and the report runs over the platform runtime. */
@Module({
  imports: [
    RemoteIdentityAuthModule,
    HttpModule.forRoot({
      contract: reportsContract,
      catalogs: REPORTS_ERROR_CATALOGS,
    }),
    ValkeyMeteringModule,
    MeteringModule.forRoot({
      service: reportsContract.service,
      counters: ValkeyUsageCounterStore,
    }),
    ProjectionsModule,
    CatalogModule,
    RunsModule,
    TenantMoveModule.forFeature({
      calls: ReportsTenantMoveCalls,
      manifests: [
        RunsModule.tenantMoveManifest,
        ProjectionsModule.tenantMoveManifest,
        // generated:modules:manifests
      ],
    }),
    TenantDirectoryDescribeModule.forFeature(
      ReportsTenantDirectoryDescribeCall,
    ),
    TenantSagasModule.forFeature(ReportsTenantSagasCall),
    TenantDirectoryModule.forFeature({
      service: reportsContract.service,
      manifests: [
        RunsModule.tenantMoveManifest,
        ProjectionsModule.tenantMoveManifest,
        // generated:modules:manifests
      ],
      calls: ReportsTenantDirectoryCalls,
    }),
    // generated:modules
  ],
})
export class ReportsServiceModule {}
