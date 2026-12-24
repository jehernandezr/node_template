import {
  Access,
  defineRoute,
  HttpMethod,
  PlatformErrorCode,
} from '@contracts/platform';
import {
  Permission,
  PlanFeature,
  SessionGuardErrors,
} from '@contracts/identity';
import {
  WebhooksErrorCode as E,
  WebhooksRoute,
} from '../enums/identifiers.enum.ts';
import {
  DeliveryListSchema,
  DeliveryViewSchema,
  EndpointDeliveryRequestSchema,
} from '../schemas/delivery.schema.ts';
import {
  CreateEndpointRequestSchema,
  EndpointListSchema,
  EndpointRequestSchema,
  EndpointSecretViewSchema,
  EndpointViewSchema,
} from '../schemas/endpoint.schema.ts';

const ACCESS = Access.authenticated({
  permissions: [Permission.WebhooksManage],
  features: [PlanFeature.Webhooks],
});

const GUARD_ERRORS = [
  ...SessionGuardErrors,
  PlatformErrorCode.AccessFeatureNotIncluded,
] as const;

/** `GET /v1/webhooks/endpoints`: the endpoints of the active tenant. */
export const ListEndpointsRoute = defineRoute({
  id: WebhooksRoute.ListEndpoints,
  method: HttpMethod.Get,
  path: '/v1/webhooks/endpoints',
  response: EndpointListSchema,
  errors: GUARD_ERRORS,
  access: ACCESS,
  description: 'Lists the endpoints of the tenant, without their secrets.',
});

/** `POST /v1/webhooks/endpoints`: registers an endpoint and returns its signing secret once. */
export const CreateEndpointRoute = defineRoute({
  id: WebhooksRoute.CreateEndpoint,
  method: HttpMethod.Post,
  path: '/v1/webhooks/endpoints',
  request: CreateEndpointRequestSchema,
  response: EndpointSecretViewSchema,
  successStatus: 201,
  errors: [...GUARD_ERRORS, E.UrlNotAllowed, E.LimitReached],
  access: ACCESS,
  description:
    'Registers an HTTPS endpoint of the public internet for some events and returns its signing secret, shown only now.',
});

/** `DELETE /v1/webhooks/endpoints/{endpointId}`: removes an endpoint. */
export const DeleteEndpointRoute = defineRoute({
  id: WebhooksRoute.DeleteEndpoint,
  method: HttpMethod.Delete,
  path: '/v1/webhooks/endpoints/{endpointId}',
  request: EndpointRequestSchema,
  successStatus: 204,
  errors: [...GUARD_ERRORS, E.EndpointNotFound],
  access: ACCESS,
  description: 'Removes an endpoint; it receives nothing more.',
});

/** `POST /v1/webhooks/endpoints/{endpointId}/secret`: issues a new signing secret. */
export const RotateEndpointSecretRoute = defineRoute({
  id: WebhooksRoute.RotateSecret,
  method: HttpMethod.Post,
  path: '/v1/webhooks/endpoints/{endpointId}/secret',
  request: EndpointRequestSchema,
  response: EndpointSecretViewSchema,
  errors: [...GUARD_ERRORS, E.EndpointNotFound],
  access: ACCESS,
  description:
    'Issues a new signing secret, shown only now; deliveries carry a signature with the previous one too for a day.',
});

/** `POST /v1/webhooks/endpoints/{endpointId}/enable`: lets a disabled endpoint receive deliveries again. */
export const EnableEndpointRoute = defineRoute({
  id: WebhooksRoute.EnableEndpoint,
  method: HttpMethod.Post,
  path: '/v1/webhooks/endpoints/{endpointId}/enable',
  request: EndpointRequestSchema,
  response: EndpointViewSchema,
  errors: [...GUARD_ERRORS, E.EndpointNotFound],
  access: ACCESS,
  description:
    'Enables an endpoint that was disabled after repeated failed deliveries.',
});

/** `GET /v1/webhooks/endpoints/{endpointId}/deliveries`: the latest deliveries of an endpoint. */
export const ListDeliveriesRoute = defineRoute({
  id: WebhooksRoute.ListDeliveries,
  method: HttpMethod.Get,
  path: '/v1/webhooks/endpoints/{endpointId}/deliveries',
  request: EndpointRequestSchema,
  response: DeliveryListSchema,
  errors: [...GUARD_ERRORS, E.EndpointNotFound],
  access: ACCESS,
  description:
    'Lists the latest deliveries of an endpoint, newest first, with their attempts and the last answer.',
});

/** `POST /v1/webhooks/endpoints/{endpointId}/deliveries/{deliveryId}/replay`: sends a failed delivery again. */
export const ReplayDeliveryRoute = defineRoute({
  id: WebhooksRoute.ReplayDelivery,
  method: HttpMethod.Post,
  path: '/v1/webhooks/endpoints/{endpointId}/deliveries/{deliveryId}/replay',
  request: EndpointDeliveryRequestSchema,
  response: DeliveryViewSchema,
  errors: [
    ...GUARD_ERRORS,
    E.EndpointNotFound,
    E.EndpointDisabled,
    E.DeliveryNotFound,
    E.DeliveryNotFailed,
  ],
  access: ACCESS,
  description:
    'Sends a failed delivery again from its first attempt, with the same `webhook-id` and body, so the endpoint can tell it apart from a new event.',
});
