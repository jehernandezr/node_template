import type { PushTarget } from '@contracts/identity';
import type { UserRef } from '@contracts/platform';

/** Wakes up a device's app so it requests its approvals. */
export abstract class PushNotifier {
  /**
   * Wakes a device so it pulls its pending approvals. Waking is best effort: the app also checks its approvals when
   * it opens, so a failed push does not fail the sign-in that asked for it.
   * @param user Owner of the device.
   * @param target Device to wake, with its platform and push token.
   */
  abstract wake(user: UserRef, target: PushTarget): Promise<void>;
}
