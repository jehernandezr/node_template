import type { PushMessage } from './push-message.ts';

/** The data fields every provider carries with a push, as the strings FCM requires. */
export class PushData {
  /**
   * The data of a push: its id, what it asks the app to do and, for an inbox notification, where to report it.
   * @param message Push to send.
   * @returns String fields the app reads from the push.
   */
  static of(message: PushMessage): Record<string, string> {
    return {
      notificationId: message.notificationId,
      kind: message.kind,
      ...(message.receipt !== undefined && {
        tenantId: message.receipt.tenantId,
        userId: message.receipt.userId,
        deliveryId: message.receipt.deliveryId,
      }),
    };
  }
}
