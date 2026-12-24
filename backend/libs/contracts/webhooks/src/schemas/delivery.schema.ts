import { z } from 'zod';
import { IdSchema, TimestampSchema } from '@contracts/platform';
import { WebhooksLimits } from '../constants/webhooks.constants.ts';
import { DeliveryStatus } from '../enums/webhooks.enum.ts';
import type {
  DeliveryList,
  DeliveryView,
  EndpointDeliveryRequest,
} from '../types/delivery.type.ts';
import { WebhookEventTypeSchema } from './endpoint.schema.ts';

export const DeliveryStatusSchema = z
  .enum(DeliveryStatus)
  .describe('Where the delivery stands.') satisfies z.ZodType<DeliveryStatus>;

export const DeliveryViewSchema = z
  .strictObject({
    deliveryId: IdSchema.describe(
      'Also the `webhook-id` header the endpoint receives.',
    ),
    eventType: WebhookEventTypeSchema,
    status: DeliveryStatusSchema,
    attempts: z.number().int().min(0).describe('Attempts made so far.'),
    createdAt: TimestampSchema,
    lastAttemptAt: TimestampSchema.nullable(),
    nextAttemptAt: TimestampSchema.nullable().describe(
      'When it is retried; `null` once it is no longer pending.',
    ),
    lastResponseStatus: z
      .number()
      .int()
      .nullable()
      .describe(
        'HTTP status of the last attempt; `null` when the endpoint did not answer.',
      ),
    lastError: z
      .string()
      .max(WebhooksLimits.deliveryErrorMax)
      .nullable()
      .describe('Why the last attempt failed, when it did.'),
  })
  .describe(
    'One event sent to one endpoint.',
  ) satisfies z.ZodType<DeliveryView>;

export const EndpointDeliveryRequestSchema = z
  .strictObject({ endpointId: IdSchema, deliveryId: IdSchema })
  .describe(
    'One delivery of one endpoint of the tenant.',
  ) satisfies z.ZodType<EndpointDeliveryRequest>;

export const DeliveryListSchema = z
  .strictObject({
    deliveries: z
      .array(DeliveryViewSchema)
      .max(WebhooksLimits.deliveriesListMax),
  })
  .describe(
    'The latest deliveries of an endpoint, newest first.',
  ) satisfies z.ZodType<DeliveryList>;
