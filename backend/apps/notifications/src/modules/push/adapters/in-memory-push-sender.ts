import type { PushTarget } from '@contracts/identity';
import type { PushMessage } from '../domain/push-message.ts';
import { PushReceipts, type PushReceipt } from '../domain/push-receipt.ts';
import { PushSender } from '../ports/push-sender.ts';

/** A push sent in memory mode. */
export interface SentPush {
  readonly target: PushTarget;
  readonly message: PushMessage;
}

/** Provider-less mode for local runs and tests. Stores what was sent. */
export class InMemoryPushSender extends PushSender {
  readonly sent: SentPush[] = [];

  override async send(
    target: PushTarget,
    message: PushMessage,
  ): Promise<PushReceipt> {
    this.sent.push({ target, message });
    return PushReceipts.sent(`memory-push-${this.sent.length}`);
  }
}
