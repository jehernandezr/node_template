import { Injectable } from '@nestjs/common';
import type { PushTarget } from '@contracts/identity';
import type { UserRef } from '@contracts/platform';
import type { PushMessage } from '../domain/push-message.ts';
import { PushOutcome } from '../domain/push-outcome.enum.ts';
import type { PushReceipt } from '../domain/push-receipt.ts';
import { PushReceiptKind } from '../domain/push-receipt-kind.enum.ts';
import { PushSender } from '../ports/push-sender.ts';
import { PushTargetDirectory } from '../ports/push-target-directory.ts';
import { PushFacade } from './push.facade.ts';

/**
 * Sends the push to all of the user's registered devices and asks identity to drop the tokens the provider no longer
 * knows. A drop that fails is not retried: the next push meets the same answer and asks again.
 */
@Injectable()
export class DeliverPushUseCase extends PushFacade {
  constructor(
    private readonly targets: PushTargetDirectory,
    private readonly sender: PushSender,
  ) {
    super();
  }

  /**
   * Sends to each device; a device that fails makes the whole delivery fail so it is retried, and the providers
   * collapse the repeated push by the notification id.
   * @throws Error the first provider failure, after the other devices were sent to.
   */
  override async deliver(
    user: UserRef,
    message: PushMessage,
  ): Promise<PushOutcome> {
    const targets = await this.targets.targetsOf(user);
    const results = await Promise.allSettled(
      targets.map((target) => this.sender.send(target, message)),
    );
    const receipts: PushReceipt[] = [];
    const unregistered: PushTarget[] = [];
    let failure: unknown;
    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        failure ??= result.reason;
        return;
      }
      receipts.push(result.value);
      if (result.value.kind === PushReceiptKind.Unregistered) {
        unregistered.push(targets[index] as PushTarget);
      }
    });
    await Promise.allSettled(
      unregistered.map((target) => this.targets.forget(user, target)),
    );
    if (failure !== undefined) {
      throw failure;
    }
    return targets.length === 0 ||
      receipts.some((receipt) => receipt.kind === PushReceiptKind.Sent)
      ? PushOutcome.Sent
      : PushOutcome.Skipped;
  }

  /**
   * Sends to one device; an unregistered token is dropped in identity on a best-effort basis.
   * @throws Error if the provider fails.
   */
  override async deliverTo(
    user: UserRef,
    target: PushTarget,
    message: PushMessage,
  ): Promise<PushOutcome> {
    const receipt = await this.sender.send(target, message);
    if (receipt.kind === PushReceiptKind.Unregistered) {
      await this.targets.forget(user, target).catch(() => undefined);
    }
    return receipt.kind === PushReceiptKind.Sent
      ? PushOutcome.Sent
      : PushOutcome.Skipped;
  }

  override webPushKey(): string | null {
    return this.sender.webPushKey();
  }
}
