import { Injectable } from '@nestjs/common';
import { FilesEvent } from '@contracts/files';
import { TasksEvent } from '@contracts/tasks';
import { WebhookEventType } from '@contracts/webhooks';
import { Clock, IdGenerator, TransactionManager } from '@platform/kernel';
import { WebhookDelivery } from '../domain/webhook-delivery.ts';
import { DeliveryStore } from '../ports/delivery-store.ts';
import { EndpointStore } from '../ports/endpoint-store.ts';

/** An event of another service, as the queue delivered it. */
export interface PublishedEvent {
  readonly messageId: string;
  readonly tenantId: string;
  readonly type: string;
  readonly time: string;
  readonly data: unknown;
}

/**
 * Records one pending delivery for each active endpoint of the tenant subscribed to the event. The body follows
 * Standard Webhooks: `{ type, timestamp, data }`, with the public type. A repeated message records nothing new.
 */
@Injectable()
export class RecordDeliveriesUseCase {
  private static readonly PUBLIC_TYPES: Readonly<
    Record<string, WebhookEventType>
  > = {
    [TasksEvent.TaskCreated]: WebhookEventType.TaskCreated,
    [TasksEvent.TaskUpdated]: WebhookEventType.TaskUpdated,
    [TasksEvent.TaskDeleted]: WebhookEventType.TaskDeleted,
    [FilesEvent.FileReady]: WebhookEventType.FileReady,
    [FilesEvent.FileDeleted]: WebhookEventType.FileDeleted,
  };

  constructor(
    private readonly endpoints: EndpointStore,
    private readonly deliveries: DeliveryStore,
    private readonly transactions: TransactionManager,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  /**
   * Turns an event into one pending delivery per subscribed endpoint.
   * @param event Message id, tenant, internal type, time and payload.
   * @returns How many deliveries it recorded.
   */
  async execute(event: PublishedEvent): Promise<number> {
    const eventType = RecordDeliveriesUseCase.PUBLIC_TYPES[event.type] ?? null;
    if (eventType === null) {
      return 0;
    }
    const at = this.clock.now();
    const body = JSON.stringify({
      type: eventType,
      timestamp: event.time,
      data: event.data,
    });
    return this.transactions.runInTransaction(async () => {
      const subscribed = (
        await this.endpoints.forTenant(event.tenantId).list()
      ).filter((endpoint) => endpoint.receives(eventType));
      const deliveries = subscribed.map((endpoint) =>
        WebhookDelivery.create({
          id: this.ids.next().toString(),
          tenantId: event.tenantId,
          endpointId: endpoint.id,
          messageId: event.messageId,
          eventType,
          body,
          at,
        }),
      );
      await this.deliveries.forTenant(event.tenantId).addAll(deliveries);
      return deliveries.length;
    });
  }
}
