import { Injectable } from '@nestjs/common';
import { SendSmsRpc } from '@contracts/notifications';
import { InternalClient } from '@platform/internal-api';
import { IdGenerator } from '@platform/kernel';
import { RpcOutcomeKind } from '@platform/primitives';
import { NotificationsUnavailableError } from '../../../shared/errors/notifications-unavailable.error.ts';
import { IdentitySmsSender } from '../ports/identity-sms-sender.ts';
import type { OutgoingSms } from '../domain/outgoing-sms.ts';

/**
 * Real SMS (`IDENTITY_MAILER=notifications`): requests the send from notifications through the internal API, so
 * codes never go through the bus. The call is not retried: the person asks for a new code instead.
 */
@Injectable()
export class NotificationsIdentitySmsSender extends IdentitySmsSender {
  constructor(
    private readonly client: InternalClient,
    private readonly ids: IdGenerator,
  ) {
    super();
  }

  /** @throws NotificationsUnavailableError if notifications does not confirm the send. */
  override async send(sms: OutgoingSms): Promise<void> {
    const outcome = await this.client.call(
      SendSmsRpc,
      {
        template: sms.template,
        to: sms.to,
        locale: sms.locale,
        code: sms.code,
      },
      { idempotencyKey: this.ids.next().toString() },
    );
    if (outcome.kind !== RpcOutcomeKind.Success) {
      throw new NotificationsUnavailableError(SendSmsRpc.id, outcome.kind);
    }
  }
}
