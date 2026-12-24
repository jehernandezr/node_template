import type { WebhookDelivery } from '../domain/webhook-delivery.ts';

/** The deliveries of a tenant, in its shard, and the due ones of every shard. */
export abstract class DeliveryStore {
  /**
   * The store routed to a tenant.
   * @param tenantId Tenant.
   * @returns The store.
   */
  abstract forTenant(tenantId: string): this;

  /**
   * Stores new deliveries; one that repeats an endpoint and a message already stored is ignored.
   * @param deliveries Deliveries of one message.
   */
  abstract addAll(deliveries: readonly WebhookDelivery[]): Promise<void>;

  /**
   * The latest deliveries of an endpoint of the tenant.
   * @param endpointId Endpoint.
   * @param limit Most deliveries to return.
   * @returns The deliveries, newest first.
   */
  abstract listOf(
    endpointId: string,
    limit: number,
  ): Promise<readonly WebhookDelivery[]>;

  /**
   * A delivery of the tenant.
   * @param deliveryId Delivery.
   * @returns The delivery, or `null` when the tenant has none with that id.
   */
  abstract find(deliveryId: string): Promise<WebhookDelivery | null>;

  /**
   * Stores the changes of a delivery of the tenant.
   * @param delivery Delivery.
   */
  abstract save(delivery: WebhookDelivery): Promise<void>;

  /**
   * The pending deliveries due at a time, across the tenants of every shard, oldest due first.
   * @param at Time.
   * @param limit Most deliveries to return per shard.
   * @returns The due deliveries.
   */
  abstract due(at: Date, limit: number): Promise<readonly WebhookDelivery[]>;
}
