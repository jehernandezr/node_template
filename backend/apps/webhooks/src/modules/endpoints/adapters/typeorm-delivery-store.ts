import { Injectable } from '@nestjs/common';
import { DeliveryStatus, type WebhookEventType } from '@contracts/webhooks';
import {
  AcrossShards,
  RepositoryKit,
  TenantIsolatedRepository,
  TenantMaintenanceSession,
  TenantWriteFence,
} from '@platform/persistence';
import { LessThanOrEqual } from 'typeorm';
import { WebhookDelivery } from '../domain/webhook-delivery.ts';
import { DeliveryStore } from '../ports/delivery-store.ts';
import { WebhookDeliveryEntity } from './entities/webhook-delivery.entity.ts';

/**
 * `DeliveryStore` over `webhook_deliveries`: a tenant's rows under its row security, and the due rows of every shard
 * in a maintenance transaction, leaving out the tenants already moved away.
 */
@Injectable()
export class TypeOrmDeliveryStore
  extends TenantIsolatedRepository
  implements DeliveryStore
{
  constructor(
    kit: RepositoryKit,
    private readonly maintenance: TenantMaintenanceSession,
  ) {
    super(kit);
  }

  async addAll(deliveries: readonly WebhookDelivery[]): Promise<void> {
    if (deliveries.length === 0) {
      return;
    }
    await this.write((manager) =>
      manager
        .createQueryBuilder()
        .insert()
        .into(WebhookDeliveryEntity)
        .values(
          deliveries.map((delivery) => TypeOrmDeliveryStore.rowOf(delivery)),
        )
        .orIgnore()
        .execute(),
    );
  }

  async listOf(
    endpointId: string,
    limit: number,
  ): Promise<readonly WebhookDelivery[]> {
    const rows = await this.read((manager) =>
      manager.find(WebhookDeliveryEntity, {
        where: { tenantId: this.tenantId(), endpointId },
        order: { createdAt: 'DESC', id: 'DESC' },
        take: limit,
      }),
    );
    return rows.map((row) => TypeOrmDeliveryStore.deliveryOf(row));
  }

  async find(deliveryId: string): Promise<WebhookDelivery | null> {
    const row = await this.read((manager) =>
      manager.findOne(WebhookDeliveryEntity, {
        where: { id: deliveryId, tenantId: this.tenantId() },
      }),
    );
    return row === null ? null : TypeOrmDeliveryStore.deliveryOf(row);
  }

  async save(delivery: WebhookDelivery): Promise<void> {
    const { id, ...changes } = TypeOrmDeliveryStore.rowOf(delivery);
    await this.write((manager) =>
      manager.update(
        WebhookDeliveryEntity,
        { id, tenantId: this.tenantId() },
        changes,
      ),
    );
  }

  async due(at: Date, limit: number): Promise<readonly WebhookDelivery[]> {
    const outcome = await this.maintenance.everyShard((manager) =>
      manager.find(WebhookDeliveryEntity, {
        where: {
          status: DeliveryStatus.Pending,
          nextAttemptAt: LessThanOrEqual(at),
          tenantId: TenantWriteFence.unfencedTenant(),
        },
        order: { nextAttemptAt: 'ASC' },
        take: limit,
      }),
    );
    return AcrossShards.rows(outcome).map((row) =>
      TypeOrmDeliveryStore.deliveryOf(row),
    );
  }

  private static rowOf(delivery: WebhookDelivery): WebhookDeliveryEntity {
    const state = delivery.snapshot();
    const row = new WebhookDeliveryEntity();
    row.id = state.id;
    row.tenantId = state.tenantId;
    row.endpointId = state.endpointId;
    row.messageId = state.messageId;
    row.eventType = state.eventType;
    row.body = state.body;
    row.status = state.status;
    row.attempts = state.attempts;
    row.createdAt = state.createdAt;
    row.nextAttemptAt = state.nextAttemptAt;
    row.lastAttemptAt = state.lastAttemptAt;
    row.lastResponseStatus = state.lastResponseStatus;
    row.lastError = state.lastError;
    return row;
  }

  private static deliveryOf(row: WebhookDeliveryEntity): WebhookDelivery {
    return WebhookDelivery.restore({
      id: row.id,
      tenantId: row.tenantId,
      endpointId: row.endpointId,
      messageId: row.messageId,
      eventType: row.eventType as WebhookEventType,
      body: row.body,
      status: row.status as DeliveryStatus,
      attempts: row.attempts,
      createdAt: row.createdAt,
      nextAttemptAt: row.nextAttemptAt,
      lastAttemptAt: row.lastAttemptAt,
      lastResponseStatus: row.lastResponseStatus,
      lastError: row.lastError,
    });
  }
}
