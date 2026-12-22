import { WebhookEndpoint } from '../../../domain/webhook-endpoint.ts';
import { EndpointStore } from '../../../ports/endpoint-store.ts';

/** `EndpointStore` over shared rows; each `forTenant` view sees one tenant's. Rows are copies, as in a database. */
export class InMemoryEndpointStore extends EndpointStore {
  constructor(
    readonly rows: WebhookEndpoint[] = [],
    private readonly tenantId: string | null = null,
  ) {
    super();
  }

  override forTenant(tenantId: string): this {
    return new InMemoryEndpointStore(this.rows, tenantId) as this;
  }

  override async list(): Promise<readonly WebhookEndpoint[]> {
    return this.owned().map((row) => InMemoryEndpointStore.copy(row));
  }

  override async count(): Promise<number> {
    return this.owned().length;
  }

  override async find(endpointId: string): Promise<WebhookEndpoint | null> {
    const row = this.owned().find((endpoint) => endpoint.id === endpointId);
    return row === undefined ? null : InMemoryEndpointStore.copy(row);
  }

  override async add(endpoint: WebhookEndpoint): Promise<void> {
    this.rows.push(InMemoryEndpointStore.copy(endpoint));
  }

  override async save(endpoint: WebhookEndpoint): Promise<void> {
    const index = this.indexOf(endpoint.id);
    if (index >= 0) {
      this.rows[index] = InMemoryEndpointStore.copy(endpoint);
    }
  }

  override async remove(endpointId: string): Promise<boolean> {
    const index = this.indexOf(endpointId);
    if (index < 0) {
      return false;
    }
    this.rows.splice(index, 1);
    return true;
  }

  private indexOf(endpointId: string): number {
    const tenant = this.tenant();
    return this.rows.findIndex(
      (row) => row.id === endpointId && row.snapshot().tenantId === tenant,
    );
  }

  private owned(): WebhookEndpoint[] {
    const tenant = this.tenant();
    return this.rows.filter((row) => row.snapshot().tenantId === tenant);
  }

  private tenant(): string {
    if (this.tenantId === null) {
      throw new Error('forTenant was not called');
    }
    return this.tenantId;
  }

  private static copy(endpoint: WebhookEndpoint): WebhookEndpoint {
    return WebhookEndpoint.restore(endpoint.snapshot());
  }
}
