import type { PushTarget } from '@contracts/identity';
import type { PushMessage } from '../domain/push-message.ts';
import type { PushReceipt } from '../domain/push-receipt.ts';

/** Push provider for a platform (APNs, FCM, Web Push). */
export abstract class PushSender {
  /**
   * Sends the push to one device.
   * @param target Device token and platform.
   * @param message Push title and body.
   * @returns What the provider answered: sent with its id, skipped, or the token is no longer registered.
   * @throws Error if the provider fails or refuses the request for another reason: the delivery is retried.
   */
  abstract send(target: PushTarget, message: PushMessage): Promise<PushReceipt>;

  /**
   * The VAPID public key browsers subscribe with.
   * @returns The key in base64url, or null when this sender does not deliver Web Push.
   */
  webPushKey(): string | null {
    return null;
  }
}
