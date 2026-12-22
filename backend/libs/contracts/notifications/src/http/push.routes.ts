import {
  Access,
  defineRoute,
  HttpMethod,
  PlatformErrorCode,
} from '@contracts/platform';
import { NotificationsRoute } from '../enums/identifiers.enum.ts';
import { PushReceiptRequestSchema } from '../schemas/notification.schema.ts';

/**
 * `POST /v1/notifications/push-receipts`: a device reports that a push arrived or was opened. It is public because
 * the code that receives a push in the background has no session; the tenant, the user and the delivery come from
 * the push data, and an unknown delivery is ignored.
 */
export const RecordPushReceiptRoute = defineRoute({
  id: NotificationsRoute.RecordPushReceipt,
  method: HttpMethod.Post,
  path: '/v1/notifications/push-receipts',
  request: PushReceiptRequestSchema,
  errors: [PlatformErrorCode.RateLimitExceeded],
  access: Access.public(),
  description:
    'Records that a push reached the device or that the person opened it.',
});
