import type {
  EndpointStatus,
  WebhookEventType,
} from '../enums/webhooks.enum.ts';

/** An endpoint a tenant registers to receive its events. */
export interface EndpointView {
  endpointId: string;
  url: string;
  eventTypes: WebhookEventType[];
  description: string | null;
  status: EndpointStatus;
  createdAt: string;
  secretRotatedAt: string;
}

export interface EndpointList {
  endpoints: EndpointView[];
}

/** An endpoint with its signing secret, shown only when it is created or rotated. */
export interface EndpointSecretView {
  endpoint: EndpointView;
  secret: string;
}

export interface CreateEndpointRequest {
  url: string;
  eventTypes: WebhookEventType[];
  description: string | null;
}

export interface EndpointRequest {
  endpointId: string;
}
