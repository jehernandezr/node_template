import type {
  ErasedDelivery,
  NotificationChannel,
} from '@contracts/notifications';
import type { UserRef } from '@contracts/platform';
import type { NotifyInput } from './use-cases/notify.input.js';

/** The single entry point for notifications: the type sets the criticality and the preferences, the channels. */
export abstract class DispatchFacade {
  /**
   * Returns the channels it went out through; empty if the user no longer exists.
   * @param input User, type, parameters and idempotency id.
   * @returns The channels used.
   */
  abstract notify(input: NotifyInput): Promise<readonly NotificationChannel[]>;

  /**
   * Deletes the user's deliveries; repeating it deletes nothing.
   * @param user User whose deliveries are deleted.
   * @returns The deleted deliveries, for the restore.
   */
  abstract eraseUser(user: UserRef): Promise<ErasedDelivery[]>;

  /**
   * Puts back the deliveries an erase deleted.
   * @param user Owner of the deliveries.
   * @param deliveries Deliveries to put back.
   * @returns How many were inserted.
   */
  abstract restoreUser(
    user: UserRef,
    deliveries: readonly ErasedDelivery[],
  ): Promise<number>;
}
