import { Module } from '@nestjs/common';
import {
  AgreementsTenantDirectoryRpcs,
  AgreementsTenantDirectoryDescribeRpc,
  AgreementsTenantMoveRpcs,
  agreementsContract,
} from '@contracts/agreements';
import { HttpModule } from '@platform/http/nest';
import { RemoteIdentityAuthModule } from '@platform/service/nest';
import {
  TenantDirectoryDescribeModule,
  TenantDirectoryModule,
  TenantMoveModule,
} from '@platform/tenant-move/nest';
import { AGREEMENTS_ERROR_CATALOGS } from './shared/constants/agreements-error-catalogs.constants.ts';
import { AgreementsModule } from './modules/agreements/agreements.module.ts';
// generated:modules:imports

/** Root module of agreements: its modules over the platform runtime. */
@Module({
  imports: [
    RemoteIdentityAuthModule,
    HttpModule.forRoot({
      contract: agreementsContract,
      catalogs: AGREEMENTS_ERROR_CATALOGS,
    }),
    TenantMoveModule.forFeature({
      rpcs: AgreementsTenantMoveRpcs,
      manifests: [
        AgreementsModule.tenantMoveManifest,
        // generated:modules:manifests
      ],
    }),
    TenantDirectoryDescribeModule.forFeature(
      AgreementsTenantDirectoryDescribeRpc,
    ),
    TenantDirectoryModule.forFeature({
      service: agreementsContract.service,
      manifests: [
        AgreementsModule.tenantMoveManifest,
        // generated:modules:manifests
      ],
      rpcs: AgreementsTenantDirectoryRpcs,
    }),
    AgreementsModule,
    // generated:modules
  ],
})
export class AgreementsServiceModule {}
