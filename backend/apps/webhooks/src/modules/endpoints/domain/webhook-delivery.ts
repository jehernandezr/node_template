import {
  DeliveryStatus,
  WebhooksLimits,
  type WebhookEventType,
} from '@contracts/webhooks';
import { DurationMs } from '@platform/kernel';
import { WebhooksError } from './webhooks.error.ts';

/** The stored state of a delivery. `body` is the exact JSON the endpoint receives and the signature covers. */
export interface WebhookDeliveryState {
  readonly id: string;
  readonly tenantId: string;
  readonly endpointId: string;
  readonly messageId: string;
  readonly eventType: WebhookEventType;
  readonly body: string;
  readonly status: DeliveryStatus;
  readonly attempts: number;
  readonly createdAt: Date;
  readonly nextAttemptAt: Date | null;
  readonly lastAttemptAt: Date | null;
  readonly lastResponseStatus: number | null;
  readonly lastError: string | null;
}

/** What one attempt got: an HTTP status, or an error when the endpoint did not answer. */
export interface DeliveryAttempt {
  readonly at: Date;
  readonly responseStatus: number | null;
  readonly error: string | null;
}

/** A new delivery of an event to an endpoint. */
export interface DeliveryRequest {
  readonly id: string;
  readonly tenantId: string;
  readonly endpointId: string;
  readonly messageId: string;
  readonly eventType: WebhookEventType;
  readonly body: string;
  readonly at: Date;
}

/**
 * One event sent to one endpoint. The first attempt is due at once and each failure waits the next step of
 * `RETRY_DELAYS_MS` (the schedule of Svix: 5 seconds, 5 minutes, 30 minutes, 2, 5, 10 and 10 hours), so a delivery
 * fails after eight attempts over about a day. Only a 2xx answer delivers it.
 */
export class WebhookDelivery {
  static readonly RETRY_DELAYS_MS: readonly number[] = [
    5 * DurationMs.Second,
    5 * DurationMs.Minute,
    30 * DurationMs.Minute,
    2 * DurationMs.Hour,
    5 * DurationMs.Hour,
    10 * DurationMs.Hour,
    10 * DurationMs.Hour,
  ];

  private constructor(private state: WebhookDeliveryState) {}

  /**
   * A pending delivery, due at once.
   * @param request Ids, event and body.
   * @returns The delivery.
   */
  static create(request: DeliveryRequest): WebhookDelivery {
    return new WebhookDelivery({
      id: request.id,
      tenantId: request.tenantId,
      endpointId: request.endpointId,
      messageId: request.messageId,
      eventType: request.eventType,
      body: request.body,
      status: DeliveryStatus.Pending,
      attempts: 0,
      createdAt: request.at,
      nextAttemptAt: request.at,
      lastAttemptAt: null,
      lastResponseStatus: null,
      lastError: null,
    });
  }

  /**
   * A delivery read from the store.
   * @param state Its stored state.
   * @returns The delivery.
   */
  static restore(state: WebhookDeliveryState): WebhookDelivery {
    return new WebhookDelivery(state);
  }

  /** Identifies the delivery; it is also the `webhook-id` the endpoint receives on every attempt. */
  get id(): string {
    return this.state.id;
  }

  /**
   * A copy of the state, for the store and the views.
   * @returns The state.
   */
  snapshot(): WebhookDeliveryState {
    return { ...this.state };
  }

  /**
   * Records an attempt: a 2xx delivers it, anything else schedules the next retry or fails it after the last one.
   * @param attempt Time and answer of the attempt.
   * @returns Whether it was delivered.
   */
  recordAttempt(attempt: DeliveryAttempt): boolean {
    const attempts = this.state.attempts + 1;
    const delivered =
      attempt.responseStatus !== null &&
      attempt.responseStatus >= 200 &&
      attempt.responseStatus < 300;
    const delay = WebhookDelivery.RETRY_DELAYS_MS[attempts - 1];
    const status = delivered
      ? DeliveryStatus.Delivered
      : delay === undefined
        ? DeliveryStatus.Failed
        : DeliveryStatus.Pending;
    this.state = {
      ...this.state,
      attempts,
      status,
      lastAttemptAt: attempt.at,
      lastResponseStatus: attempt.responseStatus,
      lastError:
        attempt.error === null
          ? null
          : attempt.error.slice(0, WebhooksLimits.deliveryErrorMax),
      nextAttemptAt:
        status === DeliveryStatus.Pending && delay !== undefined
          ? new Date(attempt.at.getTime() + delay)
          : null,
    };
    return delivered;
  }

  /**
   * Sends a failed delivery again: it is pending from now, with the whole retry schedule ahead and the same id and
   * body, so the endpoint can recognize it.
   * @param at Time of the request.
   * @throws WebhooksError `WEBHOOKS.DELIVERY.NOT_FAILED` when it is pending or delivered.
   */
  replay(at: Date): void {
    if (this.state.status !== DeliveryStatus.Failed) {
      throw WebhooksError.deliveryNotFailed(this.state.status);
    }
    this.state = {
      ...this.state,
      status: DeliveryStatus.Pending,
      attempts: 0,
      nextAttemptAt: at,
    };
  }

  /**
   * Stops a pending delivery whose endpoint was disabled or removed.
   * @param reason Why it stopped.
   */
  abandon(reason: string): void {
    this.state = {
      ...this.state,
      status: DeliveryStatus.Failed,
      nextAttemptAt: null,
      lastError: reason.slice(0, WebhooksLimits.deliveryErrorMax),
    };
  }
}
