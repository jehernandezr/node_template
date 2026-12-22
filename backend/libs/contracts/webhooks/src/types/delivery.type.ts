import type {
  DeliveryStatus,
  WebhookEventType,
} from '../enums/webhooks.enum.ts';

/** One event sent, or still to send, to one endpoint. */
export interface DeliveryView {
  deliveryId: string;
  eventType: WebhookEventType;
  status: DeliveryStatus;
  attempts: number;
  createdAt: string;
  lastAttemptAt: string | null;
  nextAttemptAt: string | null;
  lastResponseStatus: number | null;
  lastError: string | null;
}

export interface DeliveryList {
  deliveries: DeliveryView[];
}
