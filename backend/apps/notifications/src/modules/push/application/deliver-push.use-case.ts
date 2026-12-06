import { Injectable } from '@nestjs/common';
import type { UserRef } from '@contracts/platform';
import type { PushMessage } from '../domain/push-message.ts';
import { PushOutcome } from '../domain/push-outcome.enum.ts';
import { PushSender } from '../ports/push-sender.ts';
import { PushTargetDirectory } from '../ports/push-target-directory.ts';
import { PushFacade } from './push.facade.ts';

/** Sends the push to all of the user's registered devices. */
@Injectable()
export class DeliverPushUseCase extends PushFacade {
  constructor(
    private readonly targets: PushTargetDirectory,
    private readonly sender: PushSender,
  ) {
    super();
  }

  override async deliver(
    user: UserRef,
    message: PushMessage,
  ): Promise<PushOutcome> {
    const targets = await this.targets.targetsOf(user);
    const ids = await Promise.all(
      targets.map((target) => this.sender.send(target, message)),
    );
    return ids.length > 0 && ids.every((id) => id === undefined)
      ? PushOutcome.Skipped
      : PushOutcome.Sent;
  }
}
