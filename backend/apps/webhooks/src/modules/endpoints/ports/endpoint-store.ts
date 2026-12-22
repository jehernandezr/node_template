import type { WebhookEndpoint } from '../domain/webhook-endpoint.ts';

/** The endpoints of a tenant, in its shard. Without `forTenant`, the tenant is the one of the request. */
export abstract class EndpointStore {
  /**
   * The store routed to a tenant.
   * @param tenantId Tenant.
   * @returns The store.
   */
  abstract forTenant(tenantId: string): this;

  /**
   * The endpoints of the tenant.
   * @returns The endpoints, oldest first.
   */
  abstract list(): Promise<readonly WebhookEndpoint[]>;

  /**
   * Counts the endpoints of the tenant.
   * @returns How many it has.
   */
  abstract count(): Promise<number>;

  /**
   * One endpoint of the tenant.
   * @param endpointId Endpoint.
   * @returns The endpoint, or `null` when the tenant has none with that id.
   */
  abstract find(endpointId: string): Promise<WebhookEndpoint | null>;

  /**
   * Stores a new endpoint.
   * @param endpoint Endpoint.
   */
  abstract add(endpoint: WebhookEndpoint): Promise<void>;

  /**
   * Stores the changes of an endpoint.
   * @param endpoint Endpoint.
   */
  abstract save(endpoint: WebhookEndpoint): Promise<void>;

  /**
   * Removes an endpoint of the tenant.
   * @param endpointId Endpoint.
   * @returns Whether it existed.
   */
  abstract remove(endpointId: string): Promise<boolean>;
}
