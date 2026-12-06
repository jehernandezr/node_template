import { defineEvent } from '@contracts/platform';
import { ReportsEvent } from '../enums/identifiers.enum.ts';
import { RunCompletedPayloadSchema } from '../schemas/event.schema.ts';

export const RunCompletedEvent = defineEvent({
  type: ReportsEvent.RunCompleted,
  payload: RunCompletedPayloadSchema,
  description:
    'A report run finished, ready or failed. Notifications tells whoever requested it.',
});
