import type { PushTarget } from '@contracts/identity';
import {
  NotificationChannel,
  PushEvent,
  type AppNotification,
  type NotificationPreferences as PreferencesView,
} from '@contracts/notifications';
import type { UserRef } from '@contracts/platform';
import type { EmailFacade, EmailRequest } from '../../../email/index.ts';
import { InboxFacade, type NotificationState } from '../../../inbox/index.ts';
import {
  NotificationPreferences,
  PreferencesFacade,
} from '../../../preferences/index.ts';
import {
  PushOutcome,
  type PushFacade,
  type PushMessage,
} from '../../../push/index.ts';
import { RealtimeFacade } from '../../../realtime/index.ts';
import type { Delivery } from '../../domain/delivery.ts';
import { DeliveryRepository } from '../../ports/delivery.repository.ts';
import type { Recipient } from '../../domain/recipient.ts';
import { RecipientDirectory } from '../../ports/recipient-directory.ts';

/** Fixed preferences per user; without them, no configured type and no quiet hours. */
export class FixedPreferences extends PreferencesFacade {
  private readonly byUser = new Map<string, PreferencesView>();

  set(userId: string, view: PreferencesView): void {
    this.byUser.set(userId, view);
  }

  override async get(user: UserRef): Promise<NotificationPreferences> {
    return NotificationPreferences.of(
      this.byUser.get(user.userId) ?? {
        enabled: [],
        quietStart: '00:00',
        quietEnd: '00:00',
        timezone: 'UTC',
      },
    );
  }

  override async erase(user: UserRef): Promise<number> {
    return this.byUser.delete(user.userId) ? 1 : 0;
  }
}

/** In-memory inbox per user, idempotent by id like the real one. */
export class InMemoryInbox extends InboxFacade {
  readonly stored = new Map<string, NotificationState>();

  override async add(
    _user: UserRef,
    notification: NotificationState,
  ): Promise<AppNotification> {
    const kept = this.stored.get(notification.id) ?? notification;
    this.stored.set(kept.id, kept);
    return {
      id: kept.id,
      type: kept.type,
      title: kept.title,
      body: kept.body,
      createdAt: kept.createdAt.toISOString(),
      read: false,
    };
  }

  override async unreadCount(user: UserRef): Promise<number> {
    return [...this.stored.values()].filter((n) => n.userId === user.userId)
      .length;
  }

  override async withdraw(
    user: UserRef,
    notificationId: string,
  ): Promise<boolean> {
    const held = this.stored.get(notificationId);
    if (held?.userId !== user.userId) {
      return false;
    }
    this.stored.delete(notificationId);
    return true;
  }

  override async erase(user: UserRef): Promise<number> {
    const mine = [...this.stored.values()].filter(
      (n) => n.userId === user.userId,
    );
    mine.forEach((n) => this.stored.delete(n.id));
    return mine.length;
  }
}

/** Real time that stores what is published and says the user is connected if asked to. */
export class RecordingRealtime extends RealtimeFacade {
  readonly frames: Array<{ userId: string; kind: string; data: unknown }> = [];
  online = false;
  /** When set, publishing a notification throws it, as a real-time stream that cannot be reached. */
  failure: Error | undefined;

  override async notification(
    user: UserRef,
    notification: AppNotification,
  ): Promise<void> {
    if (this.failure !== undefined) {
      throw this.failure;
    }
    this.frames.push({
      userId: user.userId,
      kind: 'notification',
      data: notification,
    });
  }

  override async unreadCount(user: UserRef, count: number): Promise<void> {
    this.frames.push({
      userId: user.userId,
      kind: 'unread-count',
      data: count,
    });
  }

  override async closeSession(
    userId: string,
    sessionId: string,
  ): Promise<void> {
    this.frames.push({ userId, kind: 'session-closed', data: sessionId });
  }

  override async closeAllSessions(userId: string): Promise<void> {
    this.frames.push({ userId, kind: 'all-sessions-closed', data: null });
  }

  override async isOnline(): Promise<boolean> {
    return this.online;
  }
}

export class InMemoryDeliveries extends DeliveryRepository {
  override forUser(): this {
    return this;
  }

  readonly byId = new Map<string, Delivery>();
  locks = 0;
  /** Reads of a notification that still find nothing, as a concurrent call sees them before the first one commits. */
  staleReads = 0;

  override async save(delivery: Delivery): Promise<void> {
    this.byId.set(delivery.id, delivery);
  }

  override async add(delivery: Delivery): Promise<boolean> {
    if (this.byId.has(delivery.id)) {
      return false;
    }
    this.byId.set(delivery.id, delivery);
    return true;
  }

  override async lockNotification(): Promise<void> {
    this.locks += 1;
  }

  override async ofNotification(
    notificationId: string,
  ): Promise<readonly Delivery[]> {
    if (this.staleReads > 0) {
      this.staleReads -= 1;
      return [];
    }
    return [...this.byId.values()].filter(
      (d) => d.notificationId === notificationId,
    );
  }

  override async recordPushEvent(
    deliveryId: string,
    event: PushEvent,
    at: Date,
  ): Promise<boolean> {
    const delivery = this.byId.get(deliveryId);
    if (delivery?.channel !== NotificationChannel.Push) {
      return false;
    }
    this.byId.set(deliveryId, {
      ...delivery,
      deliveredAt: delivery.deliveredAt ?? at,
      ...(event === PushEvent.Opened && {
        openedAt: delivery.openedAt ?? at,
      }),
    });
    return true;
  }

  override async erase(userId: string): Promise<number> {
    const mine = [...this.byId.values()].filter((d) => d.userId === userId);
    mine.forEach((d) => this.byId.delete(d.id));
    return mine.length;
  }

  all(): Delivery[] {
    return [...this.byId.values()];
  }
}

export class StaticRecipients extends RecipientDirectory {
  private readonly byId = new Map<string, Recipient>();
  private readonly broken = new Set<string>();

  add(recipient: Recipient): this {
    this.byId.set(recipient.ref.userId, recipient);
    return this;
  }

  /**
   * Makes every later lookup of a user fail, as a directory that cannot read one row.
   * @param userId User whose lookups fail.
   */
  breakLookupOf(userId: string): void {
    this.broken.add(userId);
  }

  override async find(userId: string): Promise<Recipient | null> {
    if (this.broken.has(userId)) {
      throw new Error(`recipient ${userId} cannot be read`);
    }
    return this.byId.get(userId) ?? null;
  }
}

/** Email that stores the requests and can fail the next send. */
export class RecordingEmail implements EmailFacade {
  readonly sent: EmailRequest[] = [];
  failures = 0;

  async send(request: EmailRequest): Promise<string> {
    if (this.failures > 0) {
      this.failures -= 1;
      throw new Error('provider unavailable');
    }
    this.sent.push(request);
    return `email-${this.sent.length}`;
  }
}

export class RecordingPush implements PushFacade {
  readonly sent: Array<{
    user: UserRef;
    message: PushMessage;
    target?: PushTarget;
  }> = [];
  /** What each push ends as: `Skipped` stands for the `none` push sender. */
  outcome = PushOutcome.Sent;

  async deliver(user: UserRef, message: PushMessage): Promise<PushOutcome> {
    this.sent.push({ user, message });
    return this.outcome;
  }

  async deliverTo(
    user: UserRef,
    target: PushTarget,
    message: PushMessage,
  ): Promise<PushOutcome> {
    this.sent.push({ user, message, target });
    return this.outcome;
  }

  webPushKey(): string | null {
    return null;
  }
}
