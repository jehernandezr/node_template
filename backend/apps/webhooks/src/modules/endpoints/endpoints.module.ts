import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { WebhooksSettings } from '../../webhooks.settings.ts';
import { EndpointsFacade } from './application/endpoints.facade.ts';
import { LocalEndpointsFacade } from './application/local-endpoints.facade.ts';
import { ManageEndpointsUseCase } from './application/manage-endpoints.use-case.ts';
import { AesGcmSecretBox } from './adapters/aes-gcm-secret-box.ts';
import { EndpointsTenantMoveManifest } from './adapters/endpoints-tenant-move.manifest.ts';
import { WebhookEndpointEntity } from './adapters/entities/webhook-endpoint.entity.ts';
import { endpointsModuleShardMigrations } from './adapters/migrations/index.ts';
import { TypeOrmEndpointStore } from './adapters/typeorm-endpoint-store.ts';
import { EndpointsController } from './handlers/endpoints.controller.ts';
import { EndpointStore } from './ports/endpoint-store.ts';
import { SecretBox } from './ports/secret-box.ts';

/** endpoints module: the addresses each tenant registers for its events, with their sealed signing secrets. */
@Module({
  imports: [
    PersistenceModule.forFeature({ entities: [WebhookEndpointEntity] }),
  ],
  controllers: [EndpointsController],
  providers: [
    WebhooksSettings,
    { provide: SecretBox, useClass: AesGcmSecretBox },
    { provide: EndpointStore, useClass: TypeOrmEndpointStore },
    ManageEndpointsUseCase,
    { provide: EndpointsFacade, useClass: LocalEndpointsFacade },
  ],
  exports: [EndpointsFacade],
})
export class EndpointsModule {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = endpointsModuleShardMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new EndpointsTenantMoveManifest();
}
