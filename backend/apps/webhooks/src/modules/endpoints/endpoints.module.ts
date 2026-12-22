import { Module } from '@nestjs/common';
import { KmsKeysFactory } from '@platform/adapters-aws';
import { Clock } from '@platform/kernel';
import { FieldCipher, KeyManagement } from '@platform/keys';
import { PersistenceModule } from '@platform/persistence/nest';
import { WebhooksSettings } from '../../webhooks.settings.ts';
import { EndpointsFacade } from './application/endpoints.facade.ts';
import { LocalEndpointsFacade } from './application/local-endpoints.facade.ts';
import { ManageEndpointsUseCase } from './application/manage-endpoints.use-case.ts';
import { FieldCipherSecretBox } from './adapters/field-cipher-secret-box.ts';
import { KeyManagementSelector } from './adapters/key-management-selector.ts';
import { EndpointsTenantMoveManifest } from './adapters/endpoints-tenant-move.manifest.ts';
import { WebhookDeliveryEntity } from './adapters/entities/webhook-delivery.entity.ts';
import { WebhookEndpointEntity } from './adapters/entities/webhook-endpoint.entity.ts';
import { HttpsWebhookSender } from './adapters/https-webhook-sender.ts';
import { TypeOrmDeliveryStore } from './adapters/typeorm-delivery-store.ts';
import { RecordDeliveriesUseCase } from './application/record-deliveries.use-case.ts';
import { SendDueDeliveriesUseCase } from './application/send-due-deliveries.use-case.ts';
import { SendDeliveriesJob } from './handlers/send-deliveries.job.ts';
import { WebhookEventsConsumer } from './handlers/webhook-events.consumer.ts';
import { DeliveryStore } from './ports/delivery-store.ts';
import { WebhookSender } from './ports/webhook-sender.ts';
import { endpointsModuleShardMigrations } from './adapters/migrations/index.ts';
import { TypeOrmEndpointStore } from './adapters/typeorm-endpoint-store.ts';
import { EndpointsController } from './handlers/endpoints.controller.ts';
import { EndpointStore } from './ports/endpoint-store.ts';
import { SecretBox } from './ports/secret-box.ts';

/**
 * endpoints module: the addresses each tenant registers for its events, with their sealed signing secrets, and the
 * signed deliveries of the tasks and files events to them, retried until they succeed or run out.
 */
@Module({
  imports: [
    PersistenceModule.forFeature({
      entities: [WebhookEndpointEntity, WebhookDeliveryEntity],
    }),
  ],
  controllers: [EndpointsController],
  providers: [
    WebhooksSettings,
    {
      provide: KeyManagement,
      useFactory: (
        settings: WebhooksSettings,
        kms: KmsKeysFactory | undefined,
      ) => new KeyManagementSelector(settings, kms).select(),
      inject: [WebhooksSettings, { token: KmsKeysFactory, optional: true }],
    },
    {
      provide: FieldCipher,
      useFactory: (keys: KeyManagement, clock: Clock) =>
        new FieldCipher(keys, clock),
      inject: [KeyManagement, Clock],
    },
    { provide: SecretBox, useClass: FieldCipherSecretBox },
    { provide: EndpointStore, useClass: TypeOrmEndpointStore },
    { provide: DeliveryStore, useClass: TypeOrmDeliveryStore },
    { provide: WebhookSender, useClass: HttpsWebhookSender },
    ManageEndpointsUseCase,
    RecordDeliveriesUseCase,
    SendDueDeliveriesUseCase,
    WebhookEventsConsumer,
    SendDeliveriesJob,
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
