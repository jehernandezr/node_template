import { Module } from '@nestjs/common';
import {
  __Name__TenantDirectoryCalls,
  __Name__TenantDirectoryDescribeCall,
  __Name__TenantSagasCall,
  __Name__TenantMoveCalls,
  __nameCamel__Contract,
} from '@contracts/__name__';
import { HttpModule } from '@platform/http/nest';
import { RemoteIdentityAuthModule } from '@platform/service/nest';
import {
  TenantDirectoryDescribeModule,
  TenantDirectoryModule,
  TenantMoveModule,
} from '@platform/tenant-move/nest';
import { TenantSagasModule } from '@platform/saga/nest';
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
      calls: __Name__TenantMoveCalls,
      manifests: [
        // generated:modules:manifests
      ],
    }),
    TenantDirectoryDescribeModule.forFeature(__Name__TenantDirectoryDescribeCall),
    TenantSagasModule.forFeature(__Name__TenantSagasCall),
    TenantDirectoryModule.forFeature({
      service: __nameCamel__Contract.service,
      manifests: [
        // generated:modules:manifests
      ],
      calls: __Name__TenantDirectoryCalls,
    }),
    // generated:modules
  ],
})
export class __Name__ServiceModule {}
