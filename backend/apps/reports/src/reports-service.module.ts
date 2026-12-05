import { Module } from '@nestjs/common';
import { ValkeyUsageCounterStore } from '@platform/adapters-valkey';
import { ValkeyMeteringModule } from '@platform/adapters-valkey/nest';
import {
  reportsContract,
  ReportsTenantDirectoryOperations,
  ReportsTenantMoveOperations,
} from '@contracts/reports';
import { HttpModule } from '@platform/http/nest';
import { MeteringModule } from '@platform/metering/nest';
import { RemoteIdentityAuthModule } from '@platform/service/nest';
import {
  TenantDirectoryModule,
  TenantMoveModule,
} from '@platform/tenant-move/nest';
import { REPORTS_ERROR_CATALOGS } from './shared/constants/reports-error-catalogs.constants.js';
import { CatalogModule } from './modules/catalog/catalog.module.js';
import { ProjectionsModule } from './modules/projections/projections.module.js';
import { RunsModule } from './modules/runs/runs.module.js';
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
      operations: ReportsTenantMoveOperations,
      manifests: [
        RunsModule.tenantMoveManifest,
        ProjectionsModule.tenantMoveManifest,
        // generated:modules:manifests
      ],
    }),
    TenantDirectoryModule.forFeature({
      service: reportsContract.service,
      manifests: [
        RunsModule.tenantMoveManifest,
        ProjectionsModule.tenantMoveManifest,
        // generated:modules:manifests
      ],
      operations: ReportsTenantDirectoryOperations,
    }),
    // generated:modules
  ],
})
export class ReportsServiceModule {}
