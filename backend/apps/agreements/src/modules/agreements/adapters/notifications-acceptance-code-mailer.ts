import { Injectable } from '@nestjs/common';
import { GetUserProfileRpc } from '@contracts/identity';
import {
  EmailTemplate,
  SendEmailRpc,
  TemplateParameter,
} from '@contracts/notifications';
import type { UserRef } from '@contracts/platform';
import { InternalClient, PeerUnavailableError } from '@platform/internal-api';
import { RpcOutcomeKind } from '@platform/primitives';
import { AcceptanceCodeMailer } from '../ports/acceptance-code-mailer.ts';

/**
 * Reads the person's email and language from identity and asks notifications to send the code, through the internal
 * API so the code never goes through the bus.
 */
@Injectable()
export class NotificationsAcceptanceCodeMailer extends AcceptanceCodeMailer {
  constructor(private readonly client: InternalClient) {
    super();
  }

  /** @throws PeerUnavailableError if identity or notifications does not answer, or the email is not sent. */
  override async send(
    user: UserRef,
    codeId: string,
    code: string,
  ): Promise<void> {
    const profile = await this.client.call(
      GetUserProfileRpc,
      { userId: user.userId },
      { idempotencyKey: codeId },
    );
    if (profile.kind !== RpcOutcomeKind.Success) {
      throw new PeerUnavailableError(GetUserProfileRpc.id, profile.kind);
    }
    const sent = await this.client.call(
      SendEmailRpc,
      {
        messageId: codeId,
        template: EmailTemplate.AgreementCode,
        to: profile.value.email,
        locale: profile.value.locale,
        parameters: [{ name: TemplateParameter.Code, value: code }],
      },
      { idempotencyKey: codeId },
    );
    if (sent.kind !== RpcOutcomeKind.Success) {
      throw new PeerUnavailableError(SendEmailRpc.id, sent.kind);
    }
  }
}
