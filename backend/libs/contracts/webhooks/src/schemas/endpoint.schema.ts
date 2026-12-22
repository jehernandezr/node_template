import { z } from 'zod';
import { IdSchema, TimestampSchema } from '@contracts/platform';
import { WebhooksLimits } from '../constants/webhooks.constants.ts';
import { EndpointStatus, WebhookEventType } from '../enums/webhooks.enum.ts';
import type {
  CreateEndpointRequest,
  EndpointList,
  EndpointRequest,
  EndpointSecretView,
  EndpointView,
} from '../types/endpoint.type.ts';

export const WebhookEventTypeSchema = z
  .enum(WebhookEventType)
  .describe(
    'Event an endpoint receives.',
  ) satisfies z.ZodType<WebhookEventType>;

export const EndpointStatusSchema = z
  .enum(EndpointStatus)
  .describe(
    'Whether the endpoint receives deliveries.',
  ) satisfies z.ZodType<EndpointStatus>;

export const EndpointViewSchema = z
  .strictObject({
    endpointId: IdSchema,
    url: z
      .string()
      .max(WebhooksLimits.urlMax)
      .describe('HTTPS address the deliveries are posted to.'),
    eventTypes: z
      .array(WebhookEventTypeSchema)
      .describe('Events the endpoint receives.'),
    description: z.string().max(WebhooksLimits.descriptionMax).nullable(),
    status: EndpointStatusSchema,
    createdAt: TimestampSchema,
    secretRotatedAt: TimestampSchema.describe(
      'When its current signing secret was issued.',
    ),
  })
  .describe('An endpoint of the tenant.') satisfies z.ZodType<EndpointView>;

export const EndpointListSchema = z
  .strictObject({
    endpoints: z.array(EndpointViewSchema).max(WebhooksLimits.endpointsMax),
  })
  .describe('The endpoints of the tenant.') satisfies z.ZodType<EndpointList>;

export const EndpointSecretViewSchema = z
  .strictObject({
    endpoint: EndpointViewSchema,
    secret: z
      .string()
      .describe(
        'Signing secret in the `whsec_<base64>` form of Standard Webhooks; it is shown only once.',
      ),
  })
  .describe(
    'An endpoint with its new signing secret.',
  ) satisfies z.ZodType<EndpointSecretView>;

export const CreateEndpointRequestSchema = z
  .strictObject({
    url: z
      .string()
      .min(1)
      .max(WebhooksLimits.urlMax)
      .describe('HTTPS address on the public internet.'),
    eventTypes: z
      .array(WebhookEventTypeSchema)
      .min(1)
      .max(Object.keys(WebhookEventType).length)
      .refine(
        (types) => new Set(types).size === types.length,
        'Each event type appears once.',
      ),
    description: z.string().max(WebhooksLimits.descriptionMax).nullable(),
  })
  .describe('A new endpoint.') satisfies z.ZodType<CreateEndpointRequest>;

export const EndpointRequestSchema = z
  .strictObject({ endpointId: IdSchema })
  .describe('One endpoint of the tenant.') satisfies z.ZodType<EndpointRequest>;
