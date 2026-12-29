import { z } from 'zod';
import { IdentityLimits } from '@contracts/identity';
import { DeadLetterQueueNameSchema } from '@contracts/platform';
import type {
  DeadLetterQueueRequest,
  RedriveDeadLetterQueueRequest,
} from '../types/dead-letters.type.ts';

export const DeadLetterQueueRequestSchema = z
  .strictObject({ queue: DeadLetterQueueNameSchema })
  .describe('A dead-letter queue.') satisfies z.ZodType<DeadLetterQueueRequest>;

export const RedriveDeadLetterQueueRequestSchema = z
  .strictObject({
    queue: DeadLetterQueueNameSchema,
    reason: z.string().trim().min(1).max(IdentityLimits.reasonMaxLength),
  })
  .describe(
    'A redrive of a dead-letter queue and why the operator asks for it.',
  ) satisfies z.ZodType<RedriveDeadLetterQueueRequest>;
