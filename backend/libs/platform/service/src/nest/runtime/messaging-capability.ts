import type { DynamicModule, Provider, Type } from '@nestjs/common';
import { SnsSqsEnvelopePublisher } from '@platform/adapters-aws';
import { SqsConsumerModule } from '@platform/adapters-aws/nest';
import {
  ShardedRelayScopes,
  TypeOrmOutboxStore,
  TypeOrmProcessedMessageStore,
} from '@platform/adapters-postgres';
import type { ConfigEnv } from '@platform/config';
import {
  topologyFromContracts,
  type EnvelopePublisher,
  type Topology,
} from '@platform/messaging';
import { MessagingModule } from '@platform/messaging/nest';
import { RequestContextStore } from '@platform/observability';
import { ShardScope } from '@platform/persistence';
import { ShardRouter } from '@platform/sharding';
import { PlacedTenantVerifier } from '../../messaging/placed-tenant-verifier.js';
import { TenantShardDeliveryContext } from '../../messaging/tenant-shard-delivery-context.js';
import type { ServiceDefinition } from '../../service-definition.js';
import { ConsumedQueueSelector } from './consumed-queue-selector.js';
import type { RuntimeAdapters } from './platform-runtime-options.js';
import { QueueConsumption } from './queue-consumption.enum.js';

/**
 * The messaging of a service: the outbox and its relay over the topology of its own and its peers' contracts, the SQS
 * consumers of its queues and, with `requireScope`, the tenant checks of each delivery.
 */
export class MessagingCapability {
  /** The routes of the service's contract and of the contracts of its peers. */
  readonly topology: Topology;
  private readonly publisher: Type<EnvelopePublisher> | undefined;

  /**
   * @param definition Service definition.
   * @param adapters Adapters the runtime registers.
   * @param ownPublisher Publisher the service passes; without one, the AWS one when AWS is registered.
   */
  constructor(
    private readonly definition: ServiceDefinition,
    private readonly adapters: RuntimeAdapters,
    private readonly ownPublisher: Type<EnvelopePublisher> | undefined,
  ) {
    this.topology = topologyFromContracts([
      definition.contract,
      ...(definition.peerContracts ?? []),
    ]);
    this.publisher =
      ownPublisher ?? (adapters.aws ? SnsSqsEnvelopePublisher : undefined);
  }

  /**
   * `MessagingModule`, which injects the publisher by its type. With `requireScope` each delivery runs in the shard of
   * its envelope's tenant (the `processed_messages` claim lives there) and only tenants the directory places are
   * accepted. Without a publisher the relay is not registered.
   * @returns The module.
   */
  module(): DynamicModule {
    const scoped = this.scoped()
      ? {
          tenantVerifier: PlacedTenantVerifier,
          deliveryContext: TenantShardDeliveryContext,
        }
      : {};
    return MessagingModule.forRoot({
      ...scoped,
      source: this.definition.name,
      consumer: this.definition.name,
      topology: this.topology,
      outboxStore: TypeOrmOutboxStore,
      processedStore: TypeOrmProcessedMessageStore,
      relayScopes: ShardedRelayScopes,
      relay: this.publisher !== undefined,
      ...(this.publisher === undefined ? {} : { publisher: this.publisher }),
    });
  }

  /**
   * One SQS poller per queue the worker consumes: the queue of `QUEUE_URL`, or every queue of the contract without it.
   * A consumer function gets the handler of the queue of `QUEUE_URL` instead, without a poller. They are imported after
   * the modules that generate work and before health, so on shutdown they stop before the AWS clients and the
   * databases close. Without AWS nothing is consumed.
   * @param env Environment variables.
   * @param consumption How the process consumes, `QueueConsumption.None` by default.
   * @returns The consumer modules.
   * @throws InvalidServiceDefinitionError if a consumer function has no `QUEUE_URL` of a contract queue.
   */
  consumers(
    env: ConfigEnv,
    consumption: QueueConsumption = QueueConsumption.None,
  ): DynamicModule[] {
    const selector = new ConsumedQueueSelector();
    const queues = this.definition.contract.queues;
    switch (this.adapters.aws ? consumption : QueueConsumption.None) {
      case QueueConsumption.None:
        return [];
      case QueueConsumption.Poll:
        return selector.select(this.definition.name, queues, env).map((queue) =>
          SqsConsumerModule.forRoot({
            topology: this.topology,
            queue: queue.name,
          }),
        );
      case QueueConsumption.Deliveries:
        return [
          SqsConsumerModule.forRoot({
            topology: this.topology,
            queue: selector.delivered(this.definition.name, queues, env).name,
            poll: false,
          }),
        ];
    }
  }

  /**
   * Publishers other than the AWS one, which `AwsModule` already registers.
   * @returns The publisher the service passed, or none.
   */
  ownPublishers(): Type<EnvelopePublisher>[] {
    return this.ownPublisher === undefined ||
      this.ownPublisher === SnsSqsEnvelopePublisher
      ? []
      : [this.ownPublisher];
  }

  /**
   * With `requireScope`, the tenant verifier and the delivery context, built with factories.
   * @returns The providers, none for a service without `requireScope`.
   */
  deliveryProviders(): Array<Provider & { provide: Type<unknown> }> {
    if (!this.scoped()) return [];
    return [
      {
        provide: PlacedTenantVerifier,
        useFactory: (router: ShardRouter) => new PlacedTenantVerifier(router),
        inject: [ShardRouter],
      },
      {
        provide: TenantShardDeliveryContext,
        useFactory: (scope: ShardScope, context: RequestContextStore) =>
          new TenantShardDeliveryContext(scope, context),
        inject: [ShardScope, RequestContextStore],
      },
    ];
  }

  private scoped(): boolean {
    return this.definition.sharding?.requireScope === true;
  }
}
