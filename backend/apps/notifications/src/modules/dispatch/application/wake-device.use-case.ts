import { Injectable } from '@nestjs/common';
import { PushKind, type WakeDeviceInput } from '@contracts/notifications';
import { IdGenerator } from '@platform/kernel';
import { PushFacade, PushOutcome } from '../../push/index.ts';
import { NotificationTexts } from '../domain/notification-texts.ts';
import { RecipientDirectory } from '../ports/recipient-directory.ts';

/**
 * Sends one device of a user the push that opens its approval screen, in the user's language, so the person approves
 * from it a new device that is signing in. It goes to no inbox and keeps no delivery: the app pulls its approvals
 * when it opens, so a lost push only delays the prompt.
 */
@Injectable()
export class WakeDeviceUseCase {
  constructor(
    private readonly recipients: RecipientDirectory,
    private readonly push: PushFacade,
    private readonly ids: IdGenerator,
  ) {}

  /**
   * Sends the wake push.
   * @param input User and the device to wake.
   * @returns Whether the provider accepted it; false for a user notifications no longer knows.
   */
  async execute(input: WakeDeviceInput): Promise<boolean> {
    const recipient = await this.recipients.find(input.user.userId);
    if (recipient === null) {
      return false;
    }
    const text = NotificationTexts.deviceApproval(recipient.locale);
    const outcome = await this.push.deliverTo(input.user, input.target, {
      notificationId: this.ids.next().toString(),
      kind: PushKind.DeviceApproval,
      title: text.title,
      body: text.body,
    });
    return outcome === PushOutcome.Sent;
  }
}
