import { z } from 'zod';
import { DeadLetterLimits } from '../constants/dead-letters.constants.ts';
import type {
  DeadLetteredMessage,
  DeadLetteredMessages,
  DeadLetterQueueList,
  DeadLetterQueueSummary,
  DeadLetterRedrive,
} from '../types/dead-letters.type.ts';
import { TimestampSchema } from './timestamp.schema.ts';

const FieldSchema = z.string().min(1).max(DeadLetterLimits.fieldMaxLength);
const CountSchema = z.number().int().nonnegative();

export const DeadLetterQueueNameSchema = FieldSchema.regex(
  /^[a-z0-9-]+$/,
).describe('Logical name of a dead-letter queue.');

export const DeadLetterQueueSummarySchema = z
  .strictObject({ queue: DeadLetterQueueNameSchema, messages: CountSchema })
  .describe(
    'A dead-letter queue and its approximate message count.',
  ) satisfies z.ZodType<DeadLetterQueueSummary>;

export const DeadLetterQueueListSchema = z
  .strictObject({ queues: z.array(DeadLetterQueueSummarySchema) })
  .describe(
    'The dead-letter queues of the region.',
  ) satisfies z.ZodType<DeadLetterQueueList>;

export const DeadLetteredMessageSchema = z
  .strictObject({
    messageId: FieldSchema,
    type: FieldSchema.nullable(),
    error: z.string().max(DeadLetterLimits.errorMaxLength).nullable(),
    errorCode: FieldSchema.nullable(),
    receiveCount: CountSchema,
    sentAt: TimestampSchema,
  })
  .describe(
    'A message held in a dead-letter queue, with the error it landed with.',
  ) satisfies z.ZodType<DeadLetteredMessage>;

export const DeadLetteredMessagesSchema = z
  .strictObject({
    queue: DeadLetterQueueNameSchema,
    messages: z
      .array(DeadLetteredMessageSchema)
      .max(DeadLetterLimits.maxPeeked),
  })
  .describe(
    'The first messages held in a dead-letter queue.',
  ) satisfies z.ZodType<DeadLetteredMessages>;

export const DeadLetterRedriveSchema = z
  .strictObject({ queue: DeadLetterQueueNameSchema, moved: CountSchema })
  .describe(
    'How many messages a redrive moved back to their source queue.',
  ) satisfies z.ZodType<DeadLetterRedrive>;
