import { Injectable } from '@nestjs/common';
import {
  WebhooksLimits,
  type CreateEndpointRequest,
  type DeliveryList,
  type DeliveryView,
  type EndpointList,
  type EndpointSecretView,
  type EndpointView,
} from '@contracts/webhooks';
import {
  Clock,
  IdGenerator,
  RandomSource,
  TransactionManager,
} from '@platform/kernel';
import { WebhookEndpoint } from '../domain/webhook-endpoint.ts';
import { WebhooksError } from '../domain/webhooks.error.ts';
import { DeliveryStore } from '../ports/delivery-store.ts';
import { EndpointStore } from '../ports/endpoint-store.ts';
import { EndpointViews } from './endpoint-views.ts';

/**
 * What a tenant does with its endpoints: list, register, remove, rotate the secret, enable again, see deliveries and
 * send a failed one again.
 */
@Injectable()
export class ManageEndpointsUseCase {
  private static readonly SECRET_PREFIX = 'whsec_';

  constructor(
    private readonly endpoints: EndpointStore,
    private readonly deliveries: DeliveryStore,
    private readonly transactions: TransactionManager,
    private readonly ids: IdGenerator,
    private readonly random: RandomSource,
    private readonly clock: Clock,
  ) {}

  /**
   * The endpoints of a tenant, without their secrets.
   * @param tenantId Tenant.
   * @returns The endpoints, oldest first.
   */
  async list(tenantId: string): Promise<EndpointList> {
    const endpoints = await this.endpoints.forTenant(tenantId).list();
    return {
      endpoints: endpoints.map((endpoint) => EndpointViews.of(endpoint)),
    };
  }

  /**
   * Registers an endpoint with a new secret.
   * @param tenantId Tenant.
   * @param request Address, events and description.
   * @returns The endpoint and its secret, shown only now.
   * @throws WebhooksError `WEBHOOKS.ENDPOINT.URL_NOT_ALLOWED` when the address is not public HTTPS.
   * @throws WebhooksError `WEBHOOKS.ENDPOINT.LIMIT_REACHED` when the tenant has `WebhooksLimits.endpointsMax`.
   */
  create(
    tenantId: string,
    request: CreateEndpointRequest,
  ): Promise<EndpointSecretView> {
    const store = this.endpoints.forTenant(tenantId);
    return this.transactions.runInTransaction(async () => {
      if ((await store.count()) >= WebhooksLimits.endpointsMax) {
        throw WebhooksError.limitReached(WebhooksLimits.endpointsMax);
      }
      const endpoint = WebhookEndpoint.register({
        id: this.ids.next().toString(),
        tenantId,
        url: request.url,
        eventTypes: request.eventTypes,
        description: request.description,
        secret: this.newSecret(),
        at: this.clock.now(),
      });
      await store.add(endpoint);
      return EndpointViews.withSecret(endpoint);
    });
  }

  /**
   * Removes an endpoint.
   * @param tenantId Tenant.
   * @param endpointId Endpoint.
   * @throws WebhooksError `WEBHOOKS.ENDPOINT.NOT_FOUND` when the tenant has none with that id.
   */
  async remove(tenantId: string, endpointId: string): Promise<void> {
    if (!(await this.endpoints.forTenant(tenantId).remove(endpointId))) {
      throw WebhooksError.endpointNotFound();
    }
  }

  /**
   * Issues a new secret; the previous one keeps signing for `WebhooksLimits.previousSecretHours`.
   * @param tenantId Tenant.
   * @param endpointId Endpoint.
   * @returns The endpoint and its new secret, shown only now.
   * @throws WebhooksError `WEBHOOKS.ENDPOINT.NOT_FOUND` when the tenant has none with that id.
   */
  rotateSecret(
    tenantId: string,
    endpointId: string,
  ): Promise<EndpointSecretView> {
    return this.change(tenantId, endpointId, (endpoint) =>
      endpoint.rotate(this.newSecret(), this.clock.now()),
    ).then((endpoint) => EndpointViews.withSecret(endpoint));
  }

  /**
   * Lets a disabled endpoint receive deliveries again.
   * @param tenantId Tenant.
   * @param endpointId Endpoint.
   * @returns The endpoint.
   * @throws WebhooksError `WEBHOOKS.ENDPOINT.NOT_FOUND` when the tenant has none with that id.
   */
  enable(tenantId: string, endpointId: string): Promise<EndpointView> {
    return this.change(tenantId, endpointId, (endpoint) =>
      endpoint.enable(),
    ).then((endpoint) => EndpointViews.of(endpoint));
  }

  /**
   * The latest deliveries of an endpoint.
   * @param tenantId Tenant.
   * @param endpointId Endpoint.
   * @returns The deliveries, newest first.
   * @throws WebhooksError `WEBHOOKS.ENDPOINT.NOT_FOUND` when the tenant has none with that id.
   */
  async deliveriesOf(
    tenantId: string,
    endpointId: string,
  ): Promise<DeliveryList> {
    if ((await this.endpoints.forTenant(tenantId).find(endpointId)) === null) {
      throw WebhooksError.endpointNotFound();
    }
    const deliveries = await this.deliveries
      .forTenant(tenantId)
      .listOf(endpointId, WebhooksLimits.deliveriesListMax);
    return {
      deliveries: deliveries.map((delivery) =>
        EndpointViews.ofDelivery(delivery),
      ),
    };
  }

  /**
   * Sends a failed delivery of an active endpoint again, from its first attempt.
   * @param tenantId Tenant.
   * @param endpointId Endpoint.
   * @param deliveryId Delivery.
   * @returns The delivery, pending again.
   * @throws WebhooksError `WEBHOOKS.ENDPOINT.NOT_FOUND`, `WEBHOOKS.ENDPOINT.DISABLED`, `WEBHOOKS.DELIVERY.NOT_FOUND`
   * or `WEBHOOKS.DELIVERY.NOT_FAILED`.
   */
  replay(
    tenantId: string,
    endpointId: string,
    deliveryId: string,
  ): Promise<DeliveryView> {
    const deliveries = this.deliveries.forTenant(tenantId);
    return this.transactions.runInTransaction(async () => {
      const endpoint = await this.endpoints
        .forTenant(tenantId)
        .find(endpointId);
      if (endpoint === null) {
        throw WebhooksError.endpointNotFound();
      }
      if (!endpoint.isActive()) {
        throw WebhooksError.endpointDisabled();
      }
      const delivery = await deliveries.find(deliveryId);
      if (delivery === null || delivery.snapshot().endpointId !== endpointId) {
        throw WebhooksError.deliveryNotFound();
      }
      delivery.replay(this.clock.now());
      await deliveries.save(delivery);
      return EndpointViews.ofDelivery(delivery);
    });
  }

  private change(
    tenantId: string,
    endpointId: string,
    apply: (endpoint: WebhookEndpoint) => void,
  ): Promise<WebhookEndpoint> {
    const store = this.endpoints.forTenant(tenantId);
    return this.transactions.runInTransaction(async () => {
      const endpoint = await store.find(endpointId);
      if (endpoint === null) {
        throw WebhooksError.endpointNotFound();
      }
      apply(endpoint);
      await store.save(endpoint);
      return endpoint;
    });
  }

  private newSecret(): string {
    return (
      ManageEndpointsUseCase.SECRET_PREFIX +
      Buffer.from(this.random.bytes(WebhooksLimits.secretBytes)).toString(
        'base64',
      )
    );
  }
}
