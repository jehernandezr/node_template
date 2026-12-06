import { Injectable } from '@nestjs/common';
import type { ErasedDelivery } from '@contracts/notifications';
import type { UserRef } from '@contracts/platform';
import { DeliveryRepository } from '../../domain/ports/delivery.repository.js';

/** Deletes a user's deliveries in their shard, as part of the erasure of their data. */
@Injectable()
export class EraseUserDeliveriesUseCase {
  constructor(private readonly deliveries: DeliveryRepository) {}

  /**
   * Deletes the deliveries of a user.
   * The number of deliveries deleted; repeating it deletes nothing.
   * @param user User to erase.
   * @returns How many were deleted.
   */
  execute(user: UserRef): Promise<ErasedDelivery[]> {
    return this.deliveries.forUser(user).erase(user.userId);
  }
}
