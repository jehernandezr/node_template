import { Module } from '@nestjs/common';
import {
  FilesTenantDirectoryRpcs,
  FilesTenantDirectoryDescribeRpc,
  FilesTenantMoveRpcs,
  filesContract,
} from '@contracts/files';
import { ServedLinks } from '@platform/files';
import { ValkeyUsageCounterStore } from '@platform/adapters-valkey';
import { ValkeyMeteringModule } from '@platform/adapters-valkey/nest';
import { HttpModule } from '@platform/http/nest';
import { MeteringModule } from '@platform/metering/nest';
import { QuotasModule } from '@platform/quotas/nest';
import { RemoteIdentityAuthModule } from '@platform/service/nest';
import {
  TenantDirectoryDescribeModule,
  TenantDirectoryModule,
  TenantMoveModule,
} from '@platform/tenant-move/nest';
import { FILES_ERROR_CATALOGS } from './shared/constants/files-error-catalogs.constants.ts';
import { FilesModule } from './modules/files/files.module.ts';
import { FilesTenantMoveListener } from './modules/files/handlers/files-tenant-move.listener.ts';
// generated:modules:imports

/** Root module of files: its modules over the platform runtime. */
@Module({
  imports: [
    RemoteIdentityAuthModule,
    HttpModule.forRoot({
      contract: filesContract,
      catalogs: FILES_ERROR_CATALOGS,
      rawBodyPaths: [ServedLinks.PATH],
    }),
    ValkeyMeteringModule,
    MeteringModule.forRoot({
      service: filesContract.service,
      counters: ValkeyUsageCounterStore,
    }),
    QuotasModule,
    TenantMoveModule.forFeature({
      rpcs: FilesTenantMoveRpcs,
      manifests: [
        FilesModule.tenantMoveManifest,
        // generated:modules:manifests
      ],
      listener: FilesTenantMoveListener,
      imports: [FilesModule],
    }),
    TenantDirectoryDescribeModule.forFeature(FilesTenantDirectoryDescribeRpc),
    TenantDirectoryModule.forFeature({
      service: filesContract.service,
      manifests: [
        FilesModule.tenantMoveManifest,
        // generated:modules:manifests
      ],
      rpcs: FilesTenantDirectoryRpcs,
    }),
    FilesModule,
    // generated:modules
  ],
})
export class FilesServiceModule {}
