import { Module } from '@nestjs/common';
import {
  WebhooksTenantDirectoryRpcs,
  WebhooksTenantDirectoryDescribeRpc,
  WebhooksTenantMoveRpcs,
  webhooksContract,
} from '@contracts/webhooks';
import { HttpModule } from '@platform/http/nest';
import { RemoteIdentityAuthModule } from '@platform/service/nest';
import {
  TenantDirectoryDescribeModule,
  TenantDirectoryModule,
  TenantMoveModule,
} from '@platform/tenant-move/nest';
import { WEBHOOKS_ERROR_CATALOGS } from './shared/constants/webhooks-error-catalogs.constants.ts';
import { EndpointsModule } from './modules/endpoints/endpoints.module.ts';
// generated:modules:imports

/** Root module of webhooks: its modules over the platform runtime. */
@Module({
  imports: [
    RemoteIdentityAuthModule,
    HttpModule.forRoot({
      contract: webhooksContract,
      catalogs: WEBHOOKS_ERROR_CATALOGS,
    }),
    TenantMoveModule.forFeature({
      rpcs: WebhooksTenantMoveRpcs,
      manifests: [
        EndpointsModule.tenantMoveManifest,
        // generated:modules:manifests
      ],
    }),
    TenantDirectoryDescribeModule.forFeature(
      WebhooksTenantDirectoryDescribeRpc,
    ),
    TenantDirectoryModule.forFeature({
      service: webhooksContract.service,
      manifests: [
        EndpointsModule.tenantMoveManifest,
        // generated:modules:manifests
      ],
      rpcs: WebhooksTenantDirectoryRpcs,
    }),
    EndpointsModule,
    // generated:modules
  ],
})
export class WebhooksServiceModule {}
