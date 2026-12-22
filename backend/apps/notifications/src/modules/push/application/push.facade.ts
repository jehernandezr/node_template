import type { PushTarget } from '@contracts/identity';
import type { UserRef } from '@contracts/platform';
import type { PushMessage } from '../domain/push-message.ts';
import type { PushOutcome } from '../domain/push-outcome.enum.ts';

/** Push for the other modules. */
export abstract class PushFacade {
  /**
   * Sends to each of the user's devices.
   * @param user Recipient.
   * @param message Push title and body.
   * @returns `Skipped` if the sender delivered to none of the user's devices, otherwise `Sent`.
   */
  abstract deliver(user: UserRef, message: PushMessage): Promise<PushOutcome>;

  /**
   * Sends to one device of the user and asks identity to drop its token if the provider no longer knows it.
   * @param user Owner of the device.
   * @param target Device to send to.
   * @param message Push to send.
   * @returns `Sent` if the provider accepted it, otherwise `Skipped`.
   */
  abstract deliverTo(
    user: UserRef,
    target: PushTarget,
    message: PushMessage,
  ): Promise<PushOutcome>;

  /**
   * The VAPID public key browsers subscribe with.
   * @returns The key in base64url, or null when push does not reach browsers.
   */
  abstract webPushKey(): string | null;
}
