import type {
  DeliveryView,
  EndpointSecretView,
  EndpointView,
} from '@contracts/webhooks';
import type { WebhookDelivery } from '../domain/webhook-delivery.ts';
import type { WebhookEndpoint } from '../domain/webhook-endpoint.ts';

/** The contract views of an endpoint. */
export class EndpointViews {
  /**
   * The view of an endpoint, without its secrets.
   * @param endpoint Endpoint.
   * @returns The view.
   */
  static of(endpoint: WebhookEndpoint): EndpointView {
    const state = endpoint.snapshot();
    return {
      endpointId: state.id,
      url: state.url,
      eventTypes: [...state.eventTypes],
      description: state.description,
      status: state.status,
      createdAt: state.createdAt.toISOString(),
      secretRotatedAt: state.secretRotatedAt.toISOString(),
    };
  }

  /**
   * The view of an endpoint with its current secret, shown once.
   * @param endpoint Endpoint.
   * @returns The view.
   */
  static withSecret(endpoint: WebhookEndpoint): EndpointSecretView {
    return {
      endpoint: EndpointViews.of(endpoint),
      secret: endpoint.snapshot().secret,
    };
  }

  /**
   * The view of a delivery, without its body.
   * @param delivery Delivery.
   * @returns The view.
   */
  static ofDelivery(delivery: WebhookDelivery): DeliveryView {
    const state = delivery.snapshot();
    return {
      deliveryId: state.id,
      eventType: state.eventType,
      status: state.status,
      attempts: state.attempts,
      createdAt: state.createdAt.toISOString(),
      lastAttemptAt: state.lastAttemptAt?.toISOString() ?? null,
      nextAttemptAt: state.nextAttemptAt?.toISOString() ?? null,
      lastResponseStatus: state.lastResponseStatus,
      lastError: state.lastError,
    };
  }
}
