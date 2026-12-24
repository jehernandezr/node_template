import { DeliveryStatus } from '@contracts/webhooks';
import { WebhookDelivery } from '../../../domain/webhook-delivery.ts';
import { DeliveryStore } from '../../../ports/delivery-store.ts';

/** `DeliveryStore` over shared rows; each `forTenant` view sees one tenant's, and `due` sees them all. */
export class InMemoryDeliveryStore extends DeliveryStore {
  constructor(
    readonly rows: WebhookDelivery[] = [],
    private readonly tenantId: string | null = null,
  ) {
    super();
  }

  override forTenant(tenantId: string): this {
    return new InMemoryDeliveryStore(this.rows, tenantId) as this;
  }

  override async addAll(deliveries: readonly WebhookDelivery[]): Promise<void> {
    for (const delivery of deliveries) {
      const { endpointId, messageId } = delivery.snapshot();
      const repeated = this.rows.some(
        (row) =>
          row.snapshot().endpointId === endpointId &&
          row.snapshot().messageId === messageId,
      );
      if (!repeated) {
        this.rows.push(InMemoryDeliveryStore.copy(delivery));
      }
    }
  }

  override async listOf(
    endpointId: string,
    limit: number,
  ): Promise<readonly WebhookDelivery[]> {
    const tenant = this.tenant();
    return this.rows
      .filter(
        (row) =>
          row.snapshot().tenantId === tenant &&
          row.snapshot().endpointId === endpointId,
      )
      .reverse()
      .slice(0, limit)
      .map((row) => InMemoryDeliveryStore.copy(row));
  }

  override async find(deliveryId: string): Promise<WebhookDelivery | null> {
    const tenant = this.tenant();
    const row = this.rows.find(
      (candidate) =>
        candidate.id === deliveryId && candidate.snapshot().tenantId === tenant,
    );
    return row === undefined ? null : InMemoryDeliveryStore.copy(row);
  }

  override async save(delivery: WebhookDelivery): Promise<void> {
    const tenant = this.tenant();
    const index = this.rows.findIndex(
      (row) => row.id === delivery.id && row.snapshot().tenantId === tenant,
    );
    if (index >= 0) {
      this.rows[index] = InMemoryDeliveryStore.copy(delivery);
    }
  }

  override async due(
    at: Date,
    limit: number,
  ): Promise<readonly WebhookDelivery[]> {
    return this.rows
      .filter((row) => {
        const { status, nextAttemptAt } = row.snapshot();
        return (
          status === DeliveryStatus.Pending &&
          nextAttemptAt !== null &&
          nextAttemptAt.getTime() <= at.getTime()
        );
      })
      .slice(0, limit)
      .map((row) => InMemoryDeliveryStore.copy(row));
  }

  private tenant(): string {
    if (this.tenantId === null) {
      throw new Error('forTenant was not called');
    }
    return this.tenantId;
  }

  private static copy(delivery: WebhookDelivery): WebhookDelivery {
    return WebhookDelivery.restore(delivery.snapshot());
  }
}
