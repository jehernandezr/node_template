import { Injectable } from '@nestjs/common';
import type { UserRef } from '@contracts/platform';
import type { PushMessage } from '../../domain/push-message.js';
import { PushOutcome } from '../../domain/push-outcome.enum.js';
import { PushSender } from '../../domain/ports/push-sender.js';
import { PushTargetDirectory } from '../../domain/ports/push-target-directory.js';
import { PushFacade } from '../push.facade.js';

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
