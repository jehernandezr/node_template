import { defineEvent } from '@contracts/platform';
import { NotificationsEvent } from '../enums/identifiers.enum.ts';
import { NotificationCreatedPayloadSchema } from '../schemas/event.schema.ts';

export const NotificationCreatedEvent = defineEvent({
  type: NotificationsEvent.NotificationCreated,
  payload: NotificationCreatedPayloadSchema,
  description:
    'A notification was created: tenant, type and channels used, without text. Reports counts it.',
});
