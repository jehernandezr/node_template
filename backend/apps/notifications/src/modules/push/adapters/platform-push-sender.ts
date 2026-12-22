import type { OnModuleDestroy } from '@nestjs/common';
import { ClientPlatform, type PushTarget } from '@contracts/identity';
import type { PushMessage } from '../domain/push-message.ts';
import { PushReceipts, type PushReceipt } from '../domain/push-receipt.ts';
import { PushSender } from '../ports/push-sender.ts';
import { ApnsPushSender } from './apns-push-sender.ts';

/**
 * Routes each push to the provider of the device's platform (`NOTIFICATIONS_PUSH_SENDER=providers`). A platform
 * without a configured provider, such as Windows or Linux, is skipped.
 */
export class PlatformPushSender extends PushSender implements OnModuleDestroy {
  constructor(
    private readonly senders: Partial<Record<ClientPlatform, PushSender>>,
  ) {
    super();
  }

  override send(
    target: PushTarget,
    message: PushMessage,
  ): Promise<PushReceipt> {
    const sender = this.senders[target.platform];
    return sender === undefined
      ? Promise.resolve(PushReceipts.skipped)
      : sender.send(target, message);
  }

  /** The key of the Web Push sender, when the browsers have one. */
  override webPushKey(): string | null {
    return this.senders[ClientPlatform.Web]?.webPushKey() ?? null;
  }

  /** Closes the APNs connection when the service stops. */
  onModuleDestroy(): void {
    for (const sender of new Set(Object.values(this.senders))) {
      if (sender instanceof ApnsPushSender) {
        sender.close();
      }
    }
  }
}
