import { UserErasures } from '@platform/persistence';
import { Injectable } from '@nestjs/common';
import {
  NotificationChannel,
  NotificationCreatedEvent,
  type AppNotification,
} from '@contracts/notifications';
import { Clock, TransactionManager } from '@platform/kernel';
import { MessageBus } from '@platform/messaging';
import { DerivedIds } from '../../../../shared/utils/derived-ids.js';
import { InboxFacade } from '../../../inbox/index.js';
import {
  DeliveryPolicy,
  PreferencesFacade,
} from '../../../preferences/index.js';
import { RealtimeFacade } from '../../../realtime/index.js';
import { DeliveryStatus, type Delivery } from '../../domain/delivery.js';
import { DeliveryRepository } from '../../domain/ports/delivery.repository.js';
import { DeliveryRetrySchedule } from '../../domain/delivery-retry-schedule.js';
import {
  NotificationTexts,
  type NotificationText,
} from '../../domain/notification-texts.js';
import type { Recipient } from '../../domain/recipient.js';
import { RecipientDirectory } from '../../domain/ports/recipient-directory.js';
import { ChannelDeliverer } from '../channel-deliverer.js';
import type { NotifyInput } from './notify.input.js';

/** What the transaction of a notification stored: its notification, or none when it was stored before. */
interface StoredNotification {
  readonly channels: readonly NotificationChannel[];
  readonly notification?: AppNotification;
}

/**
 * Notifies a user. The inbox, the pending deliveries and the event are stored together in the user's
 * shard; real time, email and push go out after the commit. If the process crashes before sending,
 * the retry job finds the pending deliveries. A repeated notification returns the channels it already had and sends
 * nothing: the transaction locks the notification and reads its deliveries before it stores any, and each delivery id
 * is derived from the notification and the channel, so a delivery is stored once.
 */
@Injectable()
export class NotifyUserUseCase {
  private readonly policy = new DeliveryPolicy();

  constructor(
    private readonly recipients: RecipientDirectory,
    private readonly preferences: PreferencesFacade,
    private readonly inbox: InboxFacade,
    private readonly realtime: RealtimeFacade,
    private readonly deliveries: DeliveryRepository,
    private readonly deliverer: ChannelDeliverer,
    private readonly bus: MessageBus,
    private readonly transactions: TransactionManager,
    private readonly clock: Clock,
    private readonly erasures: UserErasures,
  ) {}

  /**
   * Notifies the user and returns the channels it went out through; empty if the user no longer exists or is erased.
   * @param input User, type, parameters and idempotency id.
   * @returns The channels used.
   */
  async notify(input: NotifyInput): Promise<readonly NotificationChannel[]> {
    const previous = await this.deliveries
      .forUser(input.user)
      .ofNotification(input.notificationId);
    if (previous.length > 0) {
      return previous.map((delivery) => delivery.channel);
    }
    if (await this.erasures.isErased(input.user)) {
      return [];
    }
    const recipient = await this.recipients.find(input.user.userId);
    if (recipient === undefined) {
      return [];
    }
    const now = this.clock.now();
    const channels = this.policy.channels({
      type: input.type,
      preferences: await this.preferences.get(input.user),
      now,
      online: await this.realtime.isOnline(input.user),
    });
    const text = NotificationTexts.of(
      input.type,
      recipient.locale,
      input.parameters,
    );
    const pending = channels.map((channel) =>
      this.deliveryOf(input, channel, text, recipient.locale, now),
    );
    const stored: StoredNotification = await this.transactions.runInTransaction(
      async () => {
        await this.deliveries
          .forUser(input.user)
          .lockNotification(input.notificationId);
        const earlier = await this.deliveries
          .forUser(input.user)
          .ofNotification(input.notificationId);
        if (earlier.length > 0) {
          return { channels: earlier.map((delivery) => delivery.channel) };
        }
        const notification = await this.inbox.add(input.user, {
          id: input.notificationId,
          userId: input.user.userId,
          type: input.type,
          ...text,
          locale: recipient.locale,
          createdAt: now,
        });
        for (const delivery of pending) {
          await this.deliveries.forUser(input.user).add(delivery);
        }
        await this.bus.publish(
          NotificationCreatedEvent,
          {
            notificationId: input.notificationId,
            tenantId: input.tenantId,
            type: input.type,
            channels: [...channels],
            createdAt: now.toISOString(),
          },
          { tenantId: input.tenantId },
        );
        return { channels, notification };
      },
    );
    const { notification } = stored;
    if (notification === undefined) {
      return stored.channels;
    }
    try {
      await this.realtime.notification(input.user, notification);
      await this.realtime.unreadCount(
        input.user,
        await this.inbox.unreadCount(input.user),
      );
    } finally {
      await this.sendOutOfApp(pending, recipient);
    }
    return channels;
  }

  private deliveryOf(
    input: NotifyInput,
    channel: NotificationChannel,
    text: NotificationText,
    locale: string,
    now: Date,
  ): Delivery {
    return {
      ...text,
      locale,
      id: DerivedIds.derive(input.notificationId, channel),
      notificationId: input.notificationId,
      userId: input.user.userId,
      homeTenantId: input.user.homeTenantId,
      channel,
      status:
        channel === NotificationChannel.InApp
          ? DeliveryStatus.Sent
          : DeliveryStatus.Pending,
      attempts: 0,
      nextAttemptAt: DeliveryRetrySchedule.firstRetryAt(now),
    };
  }

  private async sendOutOfApp(
    pending: readonly Delivery[],
    recipient: Recipient,
  ): Promise<void> {
    const outOfApp = pending.filter(
      (delivery) => delivery.channel !== NotificationChannel.InApp,
    );
    for (const delivery of outOfApp) {
      const result = await this.deliverer.deliver(delivery, recipient);
      await this.deliveries.forUser(recipient.ref).save(result);
    }
  }
}
