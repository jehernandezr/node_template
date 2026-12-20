import { ClientPlatform } from '@contracts/identity';
import type { Clock } from '@platform/kernel';
import type { NotificationsConfig } from '../../../notifications.config.ts';
import { NotificationsDefaults } from '../../../shared/constants/notifications-defaults.constants.ts';
import { PushSenderKind } from '../../../shared/enums/push-sender-kind.enum.ts';
import type { PushSender } from '../ports/push-sender.ts';
import { ApnsPushSender } from './apns-push-sender.ts';
import { FcmPushSender } from './fcm-push-sender.ts';
import { InMemoryPushSender } from './in-memory-push-sender.ts';
import { NonePushSender } from './none-push-sender.ts';
import { PlatformPushSender } from './platform-push-sender.ts';
import { WebPushSender } from './web-push-sender.ts';

/** Push settings the selector reads. */
export type PushSettings = Pick<
  NotificationsConfig,
  | 'NOTIFICATIONS_PUSH_SENDER'
  | 'NOTIFICATIONS_APNS_KEY'
  | 'NOTIFICATIONS_APNS_KEY_ID'
  | 'NOTIFICATIONS_APNS_TEAM_ID'
  | 'NOTIFICATIONS_APNS_TOPIC'
  | 'NOTIFICATIONS_APNS_URL'
  | 'NOTIFICATIONS_FCM_SERVICE_ACCOUNT'
  | 'NOTIFICATIONS_WEB_PUSH_VAPID_KEY'
  | 'NOTIFICATIONS_WEB_PUSH_SUBJECT'
>;

/** Builds the `PushSender` that `NOTIFICATIONS_PUSH_SENDER` asks for. */
export class PushSenderSelector {
  /**
   * The sender of the configured kind.
   * @param settings Push sender kind and the keys of the providers.
   * @param clock Time of the provider tokens.
   * @returns The push sender to inject.
   */
  select(
    settings: Pick<PushSettings, 'NOTIFICATIONS_PUSH_SENDER'> &
      Partial<PushSettings>,
    clock: Clock,
  ): PushSender {
    switch (settings.NOTIFICATIONS_PUSH_SENDER) {
      case PushSenderKind.Memory:
        return new InMemoryPushSender();
      case PushSenderKind.None:
        return new NonePushSender();
      case PushSenderKind.Providers:
        return this.providers(settings, clock);
    }
  }

  private providers(
    settings: Partial<PushSettings>,
    clock: Clock,
  ): PlatformPushSender {
    const senders: Partial<Record<ClientPlatform, PushSender>> = {};
    const {
      NOTIFICATIONS_APNS_KEY: apnsKey,
      NOTIFICATIONS_APNS_KEY_ID: keyId,
      NOTIFICATIONS_APNS_TEAM_ID: teamId,
      NOTIFICATIONS_APNS_TOPIC: topic,
    } = settings;
    if (apnsKey && keyId && teamId && topic) {
      const apns = new ApnsPushSender(
        {
          key: apnsKey.reveal(),
          keyId,
          teamId,
          topic,
          url: settings.NOTIFICATIONS_APNS_URL ?? NotificationsDefaults.apnsUrl,
        },
        clock,
      );
      senders[ClientPlatform.Ios] = apns;
      senders[ClientPlatform.Macos] = apns;
    }
    if (settings.NOTIFICATIONS_FCM_SERVICE_ACCOUNT) {
      senders[ClientPlatform.Android] = new FcmPushSender(
        settings.NOTIFICATIONS_FCM_SERVICE_ACCOUNT.reveal(),
        clock,
      );
    }
    const {
      NOTIFICATIONS_WEB_PUSH_VAPID_KEY: vapidKey,
      NOTIFICATIONS_WEB_PUSH_SUBJECT: subject,
    } = settings;
    if (vapidKey && subject) {
      senders[ClientPlatform.Web] = new WebPushSender(
        { vapidKey: vapidKey.reveal(), subject },
        clock,
      );
    }
    return new PlatformPushSender(senders);
  }
}
