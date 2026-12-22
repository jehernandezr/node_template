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
    return Promise.all(rows.map((row) => this.endpointOf(row)));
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
    return row === null ? null : await this.endpointOf(row);
  }

  async add(endpoint: WebhookEndpoint): Promise<void> {
    const row = await this.rowOf(endpoint);
    await this.write((manager) => manager.insert(WebhookEndpointEntity, row));
  }

  async save(endpoint: WebhookEndpoint): Promise<void> {
    const { id, ...changes } = await this.rowOf(endpoint);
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

  private async rowOf(
    endpoint: WebhookEndpoint,
  ): Promise<WebhookEndpointEntity> {
    const state = endpoint.snapshot();
    const owner = { tenantId: state.tenantId, endpointId: state.id };
    const row = new WebhookEndpointEntity();
    row.id = state.id;
    row.tenantId = state.tenantId;
    row.url = state.url;
    row.eventTypes = [...state.eventTypes];
    row.description = state.description;
    row.status = state.status;
    row.secretSealed = await this.box.seal(state.secret, owner);
    row.previousSecretSealed =
      state.previousSecret === null
        ? null
        : await this.box.seal(state.previousSecret, owner);
    row.previousSecretUntil = state.previousSecretUntil;
    row.createdAt = state.createdAt;
    row.secretRotatedAt = state.secretRotatedAt;
    row.failingSince = state.failingSince;
    return row;
  }

  private async endpointOf(
    row: WebhookEndpointEntity,
  ): Promise<WebhookEndpoint> {
    const owner = { tenantId: row.tenantId, endpointId: row.id };
    return WebhookEndpoint.restore({
      id: row.id,
      tenantId: row.tenantId,
      url: row.url,
      eventTypes: row.eventTypes as WebhookEventType[],
      description: row.description,
      status: row.status as EndpointStatus,
      secret: await this.box.open(row.secretSealed, owner),
      previousSecret:
        row.previousSecretSealed === null
          ? null
          : await this.box.open(row.previousSecretSealed, owner),
      previousSecretUntil: row.previousSecretUntil,
      createdAt: row.createdAt,
      secretRotatedAt: row.secretRotatedAt,
      failingSince: row.failingSince,
    });
  }
}
