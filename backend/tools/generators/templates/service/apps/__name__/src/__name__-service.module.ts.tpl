import { Module } from '@nestjs/common';
import {
  __Name__TenantDirectoryRpcs,
  __Name__TenantDirectoryDescribeRpc,
  __Name__TenantMoveRpcs,
  __nameCamel__Contract,
} from '@contracts/__name__';
import { HttpModule } from '@platform/http/nest';
import { RemoteIdentityAuthModule } from '@platform/service/nest';
import {
  TenantDirectoryDescribeModule,
  TenantDirectoryModule,
  TenantMoveModule,
} from '@platform/tenant-move/nest';
import { __NAME___ERROR_CATALOGS } from './shared/constants/__name__-error-catalogs.constants.ts';
// generated:modules:imports

/** Root module of __name__: its modules over the platform runtime. */
@Module({
  imports: [
    RemoteIdentityAuthModule,
    HttpModule.forRoot({
      contract: __nameCamel__Contract,
      catalogs: __NAME___ERROR_CATALOGS,
    }),
    TenantMoveModule.forFeature({
      rpcs: __Name__TenantMoveRpcs,
      manifests: [
        // generated:modules:manifests
      ],
    }),
    TenantDirectoryDescribeModule.forFeature(__Name__TenantDirectoryDescribeRpc),
    TenantDirectoryModule.forFeature({
      service: __nameCamel__Contract.service,
      manifests: [
        // generated:modules:manifests
      ],
      rpcs: __Name__TenantDirectoryRpcs,
    }),
    // generated:modules
  ],
})
export class __Name__ServiceModule {}
