import { PushKind } from '@contracts/notifications';
import { randomBytes } from 'node:crypto';
import { Secret } from '@platform/config';
import { ClientPlatform } from '@contracts/identity';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { PushSenderKind } from '../../../../shared/enums/push-sender-kind.enum.ts';
import { PushReceiptKind } from '../../domain/push-receipt-kind.enum.ts';
import { InMemoryPushSender } from '../in-memory-push-sender.ts';
import { NonePushSender } from '../none-push-sender.ts';
import { PlatformPushSender } from '../platform-push-sender.ts';
import { PushSenderSelector } from '../push-sender-selector.ts';

const ids = new SequentialIdGenerator();
const message = {
  notificationId: ids.next().toString(),
  title: 'Invoice issued',
  body: 'Invoice F-0042 was issued.',
  kind: PushKind.Notification,
};

describe('PushSenderSelector', () => {
  it.each([
    [PushSenderKind.Memory, InMemoryPushSender],
    [PushSenderKind.None, NonePushSender],
    [PushSenderKind.Providers, PlatformPushSender],
  ])('builds the %s sender', (kind, sender) => {
    expect(
      new PushSenderSelector().select(
        { NOTIFICATIONS_PUSH_SENDER: kind },
        new FixedClock(),
      ),
    ).toBeInstanceOf(sender);
  });

  it('skips the platforms whose provider has no keys', async () => {
    const sender = new PushSenderSelector().select(
      {
        NOTIFICATIONS_PUSH_SENDER: PushSenderKind.Providers,
        NOTIFICATIONS_WEB_PUSH_VAPID_KEY: new Secret(
          randomBytes(32).toString('base64url'),
        ),
        NOTIFICATIONS_WEB_PUSH_SUBJECT: 'mailto:ops@example.com',
      },
      new FixedClock(),
    );

    for (const platform of [
      ClientPlatform.Ios,
      ClientPlatform.Android,
      ClientPlatform.Windows,
    ]) {
      await expect(
        sender.send(
          { deviceId: ids.next().toString(), platform, pushToken: 'token' },
          message,
        ),
      ).resolves.toEqual({ kind: PushReceiptKind.Skipped });
    }
    await expect(
      sender.send(
        {
          deviceId: ids.next().toString(),
          platform: ClientPlatform.Web,
          pushToken: 'not-a-subscription',
        },
        message,
      ),
    ).resolves.toEqual({ kind: PushReceiptKind.Unregistered });
  });

  it('offers browsers the VAPID public key only when Web Push has its keys', () => {
    const selector = new PushSenderSelector();
    const withKeys = selector.select(
      {
        NOTIFICATIONS_PUSH_SENDER: PushSenderKind.Providers,
        NOTIFICATIONS_WEB_PUSH_VAPID_KEY: new Secret(
          randomBytes(32).toString('base64url'),
        ),
        NOTIFICATIONS_WEB_PUSH_SUBJECT: 'mailto:ops@example.com',
      },
      new FixedClock(),
    );

    expect(withKeys.webPushKey()).toMatch(/^[A-Za-z0-9_-]{87}$/);
    for (const kind of Object.values(PushSenderKind)) {
      expect(
        selector
          .select({ NOTIFICATIONS_PUSH_SENDER: kind }, new FixedClock())
          .webPushKey(),
      ).toBeNull();
    }
  });
});
