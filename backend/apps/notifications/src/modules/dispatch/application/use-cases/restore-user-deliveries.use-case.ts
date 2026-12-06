import { Injectable } from '@nestjs/common';
import type { ErasedDelivery } from '@contracts/notifications';
import type { UserRef } from '@contracts/platform';
import { DeliveryRepository } from '../../domain/ports/delivery.repository.js';

/** Undoes `EraseUserDeliveriesUseCase`: puts the deleted deliveries back in the user's shard. */
@Injectable()
export class RestoreUserDeliveriesUseCase {
  constructor(private readonly deliveries: DeliveryRepository) {}

  /**
   * Puts back the deliveries an erase deleted; one that already exists is kept, so repeating it inserts nothing.
   * @param user Owner of the deliveries.
   * @param deliveries Deliveries to put back.
   * @returns How many were inserted.
   */
  execute(
    user: UserRef,
    deliveries: readonly ErasedDelivery[],
  ): Promise<number> {
    return this.deliveries.forUser(user).restore(user, deliveries);
  }
}
