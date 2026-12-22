import { Injectable } from '@nestjs/common';
import { StandardWebhooksScheme } from '@platform/webhooks';
import { Clock } from '@platform/kernel';
import type { WebhookDelivery } from '../domain/webhook-delivery.ts';
import type { WebhookEndpoint } from '../domain/webhook-endpoint.ts';
import { DeliveryStore } from '../ports/delivery-store.ts';
import { EndpointStore } from '../ports/endpoint-store.ts';
import { WebhookSender } from '../ports/webhook-sender.ts';

/** What one pass sent. */
export interface DeliveryPass {
  readonly delivered: number;
  readonly failed: number;
  readonly abandoned: number;
}

/**
 * Sends the due deliveries of every shard, one at a time, each signed with Standard Webhooks by every secret its
 * endpoint signs with (two during a rotation). A delivery whose endpoint was disabled or removed is abandoned. Each
 * failure counts against the endpoint, which disables itself after `WebhookEndpoint.FAILING_DAYS` days of failures.
 */
@Injectable()
export class SendDueDeliveriesUseCase {
  /** Deliveries a pass takes from each shard; the job runs again soon for the rest. */
  static readonly BATCH = 100;
  private readonly scheme = new StandardWebhooksScheme();

  constructor(
    private readonly deliveries: DeliveryStore,
    private readonly endpoints: EndpointStore,
    private readonly sender: WebhookSender,
    private readonly clock: Clock,
  ) {}

  /**
   * Sends every delivery whose attempt is due, across the shards.
   * @returns How many were delivered, failed an attempt or were abandoned.
   */
  async execute(): Promise<DeliveryPass> {
    const due = await this.deliveries.due(
      this.clock.now(),
      SendDueDeliveriesUseCase.BATCH,
    );
    const pass = { delivered: 0, failed: 0, abandoned: 0 };
    for (const delivery of due) {
      const outcome = await this.send(delivery);
      pass[outcome] += 1;
    }
    return pass;
  }

  private async send(delivery: WebhookDelivery): Promise<keyof DeliveryPass> {
    const { tenantId, endpointId } = delivery.snapshot();
    const deliveries = this.deliveries.forTenant(tenantId);
    const endpoints = this.endpoints.forTenant(tenantId);
    const endpoint = await endpoints.find(endpointId);
    if (endpoint === null || !endpoint.isActive()) {
      delivery.abandon(
        endpoint === null ? 'endpoint removed' : 'endpoint disabled',
      );
      await deliveries.save(delivery);
      return 'abandoned';
    }
    const at = this.clock.now();
    const response = await this.sender.post(
      this.signed(delivery, endpoint, at),
    );
    const delivered = delivery.recordAttempt({
      at,
      responseStatus: response.status,
      error:
        response.error ??
        (response.status === null ? null : `HTTP ${response.status}`),
    });
    if (delivered) {
      endpoint.recordSuccess();
    } else {
      endpoint.recordFailure(at);
    }
    await deliveries.save(delivery);
    await endpoints.save(endpoint);
    return delivered ? 'delivered' : 'failed';
  }

  private signed(
    delivery: WebhookDelivery,
    endpoint: WebhookEndpoint,
    at: Date,
  ) {
    const { id, body } = delivery.snapshot();
    const bytes = new TextEncoder().encode(body);
    return {
      url: endpoint.snapshot().url,
      body,
      headers: {
        [StandardWebhooksScheme.ID_HEADER]: id,
        [StandardWebhooksScheme.TIMESTAMP_HEADER]: String(
          Math.floor(at.getTime() / 1000),
        ),
        [StandardWebhooksScheme.SIGNATURE_HEADER]: endpoint
          .signingSecrets(at)
          .map((secret) => this.scheme.sign(secret, id, at, bytes))
          .join(' '),
      },
    };
  }
}
