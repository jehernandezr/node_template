import { Injectable } from '@nestjs/common';
import type { PushReceiptRequest } from '@contracts/notifications';
import { Clock } from '@platform/kernel';
import { DeliveryRepository } from '../ports/delivery.repository.ts';

/**
 * Records that a push reached a device or that the person opened it, in the shard of the user the push data names.
 * A report that names no push delivery is ignored, so the public route reveals nothing about which ids exist.
 */
@Injectable()
export class RecordPushReceiptUseCase {
  constructor(
    private readonly deliveries: DeliveryRepository,
    private readonly clock: Clock,
  ) {}

  /**
   * Records the report.
   * @param receipt Tenant, user and delivery from the push data, and what happened.
   * @returns Whether a push delivery matched.
   */
  execute(receipt: PushReceiptRequest): Promise<boolean> {
    return this.deliveries
      .forUser({ userId: receipt.userId, homeTenantId: receipt.tenantId })
      .recordPushEvent(receipt.deliveryId, receipt.event, this.clock.now());
  }
}
