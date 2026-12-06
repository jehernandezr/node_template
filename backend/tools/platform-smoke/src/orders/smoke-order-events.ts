import { defineEvent } from '@contracts/platform';
import { z } from 'zod';
import { SmokeEventType } from './smoke-event-type.enum.ts';

/** Event the order publishes when confirmed; the outbox delivers it after the commit. */
export const SmokeOrderCreated = defineEvent({
  type: SmokeEventType.OrderCreated,
  payload: z.object({
    orderId: z.string(),
    customer: z.string(),
  }),
  description: 'An order was registered.',
});
