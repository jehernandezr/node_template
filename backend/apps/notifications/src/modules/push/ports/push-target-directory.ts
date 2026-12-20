import type { PushTarget } from '@contracts/identity';
import type { UserRef } from '@contracts/platform';

/** A user's devices that accept push, according to identity. */
export abstract class PushTargetDirectory {
  /**
   * Lists the devices that can receive a user's pushes.
   * @param user Recipient.
   * @returns Its push targets.
   */
  abstract targetsOf(user: UserRef): Promise<readonly PushTarget[]>;

  /**
   * Drops a device token the provider no longer accepts, unless the device registered another one since.
   * @param user Owner of the device.
   * @param target Device and the rejected token.
   */
  abstract forget(user: UserRef, target: PushTarget): Promise<void>;
}
