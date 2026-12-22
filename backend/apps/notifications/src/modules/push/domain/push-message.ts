import type { PushKind } from '@contracts/notifications';

/** Where the device reports that a push arrived or was opened. */
export interface PushReceiptTicket {
  readonly tenantId: string;
  readonly userId: string;
  readonly deliveryId: string;
}

/** What a push shows on the device and the data the app reads from it. */
export interface PushMessage {
  readonly notificationId: string;
  readonly title: string;
  readonly body: string;
  readonly kind: PushKind;
  readonly receipt?: PushReceiptTicket;
}
