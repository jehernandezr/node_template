import type { ErasedDelivery } from '@contracts/notifications';
import type { UserRef } from '@contracts/platform';
import type { Delivery } from '../delivery.js';

/** Deliveries of the notifications of one user, routed to the shard of that user with `forUser`. */
export abstract class DeliveryRepository {
  /**
   * A view of the repository on one user's data, in the shard of their home tenant.
   * @param user User and their home tenant.
   * @returns The view.
   */
  abstract forUser(user: UserRef): DeliveryRepository;

  /**
   * Saves or replaces the delivery by its id.
   * @param delivery Delivery to store.
   */
  abstract save(delivery: Delivery): Promise<void>;

  /**
   * Stores a new delivery unless one with its id is already stored.
   * @param delivery Delivery to store, with the id derived from its notification and channel.
   * @returns Whether it was stored.
   */
  abstract add(delivery: Delivery): Promise<boolean>;

  /**
   * Serializes the writers of one notification until the open transaction ends, so a repeated notification reads
   * the deliveries the first one stored before it decides.
   * @param notificationId Notification to lock.
   */
  abstract lockNotification(notificationId: string): Promise<void>;

  /**
   * Reads the deliveries of a notification.
   * @param notificationId Notification to read.
   * @returns Its deliveries, one per channel.
   */
  abstract ofNotification(notificationId: string): Promise<readonly Delivery[]>;

  /**
   * Deletes every delivery of a user.
   * @param userId User to erase.
   * @returns The deleted deliveries, for the restore.
   */
  abstract erase(userId: string): Promise<ErasedDelivery[]>;

  /**
   * Puts back the deliveries an erase deleted; one that already exists is kept.
   * @param user Owner of the deliveries.
   * @param deliveries Deliveries to put back.
   * @returns How many were inserted.
   */
  abstract restore(
    user: UserRef,
    deliveries: readonly ErasedDelivery[],
  ): Promise<number>;
}
