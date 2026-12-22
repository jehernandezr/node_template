import type { EndpointSecretView, EndpointView } from '@contracts/webhooks';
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
}
