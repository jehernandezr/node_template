import {
  defineServiceContract,
  defineTenantDirectoryRpcs,
  defineTenantDirectoryDescribeRpc,
  defineTenantMoveRpcs,
  defineScheduledJobRpcs,
  defineFeatureFlagRpcs,
} from '@contracts/platform';
import { WebhooksLimits } from './constants/webhooks.constants.ts';
import {
  WebhooksErrorCode,
  WebhooksRoute,
  WebhooksRpc,
} from './enums/identifiers.enum.ts';
import { EndpointStatus, WebhookEventType } from './enums/webhooks.enum.ts';
import { webhooksErrorCatalog } from './errors/webhooks-error-catalog.ts';
import * as http from './http/index.ts';
import * as schemas from './schemas/index.ts';

/** The tenant move RPCs of webhooks, with their exact type to register and call them. */
export const WebhooksTenantMoveRpcs = defineTenantMoveRpcs('webhooks');

/** The tenant directory RPCs of webhooks, with their exact type to register and call them. */
export const WebhooksTenantDirectoryRpcs =
  defineTenantDirectoryRpcs('webhooks');

/** The webhooks tenant directory describe call, with its exact type to register and call it. */
export const WebhooksTenantDirectoryDescribeRpc =
  defineTenantDirectoryDescribeRpc('webhooks');

/** The scheduled job RPCs of webhooks, with their exact type to register and call them. */
export const WebhooksScheduledJobRpcs = defineScheduledJobRpcs('webhooks');

/** The feature flag RPCs of webhooks, with their exact type to register and call them. */
export const WebhooksFeatureFlagRpcs = defineFeatureFlagRpcs('webhooks');

/** Contract of the webhooks service. Its routes, events and errors are added here with their enums. */
export const webhooksContract = defineServiceContract({
  service: 'webhooks',
  description:
    'Outgoing webhooks: the endpoints a tenant registers for its events, signed with Standard Webhooks.',
  enums: {
    WebhookEventType,
    EndpointStatus,
    WebhooksErrorCode,
    WebhooksRoute,
    WebhooksRpc,
  },
  constants: { WebhooksLimits },
  schemas: {
    WebhookEventType: schemas.WebhookEventTypeSchema,
    EndpointStatus: schemas.EndpointStatusSchema,
    EndpointView: schemas.EndpointViewSchema,
    EndpointList: schemas.EndpointListSchema,
    EndpointSecretView: schemas.EndpointSecretViewSchema,
    CreateEndpointRequest: schemas.CreateEndpointRequestSchema,
    EndpointRequest: schemas.EndpointRequestSchema,
  },
  routes: {
    listEndpoints: http.ListEndpointsRoute,
    createEndpoint: http.CreateEndpointRoute,
    deleteEndpoint: http.DeleteEndpointRoute,
    rotateSecret: http.RotateEndpointSecretRoute,
    enableEndpoint: http.EnableEndpointRoute,
  },
  rpcs: {
    ...WebhooksTenantMoveRpcs,
    ...WebhooksTenantDirectoryRpcs,
    tenantDirectoryDescribe: WebhooksTenantDirectoryDescribeRpc,
    ...WebhooksScheduledJobRpcs,
    ...WebhooksFeatureFlagRpcs,
  },
  errors: { WebhooksErrorCode: webhooksErrorCatalog },
});
