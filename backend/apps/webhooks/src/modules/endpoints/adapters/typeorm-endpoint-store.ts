import { Injectable } from '@nestjs/common';
import type { EndpointStatus, WebhookEventType } from '@contracts/webhooks';
import { RepositoryKit, TenantIsolatedRepository } from '@platform/persistence';
import { WebhookEndpoint } from '../domain/webhook-endpoint.ts';
import { EndpointStore } from '../ports/endpoint-store.ts';
import { SecretBox } from '../ports/secret-box.ts';
import { WebhookEndpointEntity } from './entities/webhook-endpoint.entity.ts';

/** `EndpointStore` over `webhook_endpoints` in the tenant's shard, under its row security. */
@Injectable()
export class TypeOrmEndpointStore
  extends TenantIsolatedRepository
  implements EndpointStore
{
  constructor(
    kit: RepositoryKit,
    private readonly box: SecretBox,
  ) {
    super(kit);
  }

  async list(): Promise<readonly WebhookEndpoint[]> {
    const rows = await this.read((manager) =>
      manager.find(WebhookEndpointEntity, {
        where: { tenantId: this.tenantId() },
        order: { createdAt: 'ASC', id: 'ASC' },
      }),
    );
    return rows.map((row) => this.endpointOf(row));
  }

  count(): Promise<number> {
    return this.read((manager) =>
      manager.count(WebhookEndpointEntity, {
        where: { tenantId: this.tenantId() },
      }),
    );
  }

  async find(endpointId: string): Promise<WebhookEndpoint | null> {
    const row = await this.read((manager) =>
      manager.findOneBy(WebhookEndpointEntity, {
        id: endpointId,
        tenantId: this.tenantId(),
      }),
    );
    return row === null ? null : this.endpointOf(row);
  }

  async add(endpoint: WebhookEndpoint): Promise<void> {
    await this.write((manager) =>
      manager.insert(WebhookEndpointEntity, this.rowOf(endpoint)),
    );
  }

  async save(endpoint: WebhookEndpoint): Promise<void> {
    const { id, ...changes } = this.rowOf(endpoint);
    await this.write((manager) =>
      manager.update(
        WebhookEndpointEntity,
        { id, tenantId: this.tenantId() },
        changes,
      ),
    );
  }

  async remove(endpointId: string): Promise<boolean> {
    const result = await this.write((manager) =>
      manager.delete(WebhookEndpointEntity, {
        id: endpointId,
        tenantId: this.tenantId(),
      }),
    );
    return (result.affected ?? 0) > 0;
  }

  private rowOf(endpoint: WebhookEndpoint): WebhookEndpointEntity {
    const state = endpoint.snapshot();
    const row = new WebhookEndpointEntity();
    row.id = state.id;
    row.tenantId = state.tenantId;
    row.url = state.url;
    row.eventTypes = [...state.eventTypes];
    row.description = state.description;
    row.status = state.status;
    row.secretSealed = this.box.seal(state.secret, state.id);
    row.previousSecretSealed =
      state.previousSecret === null
        ? null
        : this.box.seal(state.previousSecret, state.id);
    row.previousSecretUntil = state.previousSecretUntil;
    row.createdAt = state.createdAt;
    row.secretRotatedAt = state.secretRotatedAt;
    row.failingSince = state.failingSince;
    return row;
  }

  private endpointOf(row: WebhookEndpointEntity): WebhookEndpoint {
    return WebhookEndpoint.restore({
      id: row.id,
      tenantId: row.tenantId,
      url: row.url,
      eventTypes: row.eventTypes as WebhookEventType[],
      description: row.description,
      status: row.status as EndpointStatus,
      secret: this.box.open(row.secretSealed, row.id),
      previousSecret:
        row.previousSecretSealed === null
          ? null
          : this.box.open(row.previousSecretSealed, row.id),
      previousSecretUntil: row.previousSecretUntil,
      createdAt: row.createdAt,
      secretRotatedAt: row.secretRotatedAt,
      failingSince: row.failingSince,
    });
  }
}
