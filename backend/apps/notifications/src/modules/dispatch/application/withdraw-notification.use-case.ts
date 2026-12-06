import { Injectable } from '@nestjs/common';
import type { UserRef } from '@contracts/platform';
import { TransactionManager } from '@platform/kernel';
import { InboxFacade } from '../../inbox/index.ts';
import { RealtimeFacade } from '../../realtime/index.ts';
import { DeliveryStatus } from '../domain/delivery.ts';
import { DeliveryRepository } from '../ports/delivery.repository.ts';

/** Statuses of a delivery that has not gone out and the retry job would still attempt. */
const NOT_SENT = new Set([DeliveryStatus.Pending, DeliveryStatus.Failed]);

/**
 * Withdraws a notification, the compensation of notifying a user: the notification leaves the inbox and its deliveries
 * that have not gone out are marked withdrawn, so the retry job never sends them. An email or push already sent cannot
 * be taken back. The deliveries stay, so a repeated notification with the same id still finds them and sends nothing.
 */
@Injectable()
export class WithdrawNotificationUseCase {
  constructor(
    private readonly inbox: InboxFacade,
    private readonly deliveries: DeliveryRepository,
    private readonly realtime: RealtimeFacade,
    private readonly transactions: TransactionManager,
  ) {}

  /**
   * Withdraws the notification of the user; withdrawing it again changes nothing.
   * @param user Owner of the notification.
   * @param notificationId Notification to withdraw.
   * @returns `true` when the inbox still held it.
   */
  async execute(user: UserRef, notificationId: string): Promise<boolean> {
    const withdrawn = await this.transactions.runInTransaction(async () => {
      const deliveries = this.deliveries.forUser(user);
      await deliveries.lockNotification(notificationId);
      for (const delivery of await deliveries.ofNotification(notificationId)) {
        if (NOT_SENT.has(delivery.status)) {
          await deliveries.save({
            ...delivery,
            status: DeliveryStatus.Withdrawn,
          });
        }
      }
      return this.inbox.withdraw(user, notificationId);
    });
    if (withdrawn) {
      await this.realtime.unreadCount(user, await this.inbox.unreadCount(user));
    }
    return withdrawn;
  }
}
