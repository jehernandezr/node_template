import { Injectable } from '@nestjs/common';
import { GetUserProfileRpc, IdentityErrorCode } from '@contracts/identity';
import { InternalClient } from '@platform/internal-api';
import { IdGenerator } from '@platform/kernel';
import { RpcOutcomeKind } from '@platform/primitives';
import { IdentityUnavailableError } from '../../../shared/errors/identity-unavailable.error.ts';
import type { Recipient } from '../domain/recipient.ts';
import { RecipientDirectory } from '../ports/recipient-directory.ts';

/** Contact data through the `identity.users.get-profile.v1` call. */
@Injectable()
export class IdentityRecipientDirectory extends RecipientDirectory {
  constructor(
    private readonly client: InternalClient,
    private readonly ids: IdGenerator,
  ) {
    super();
  }

  /** @throws IdentityUnavailableError if identity does not respond. */
  override async find(userId: string): Promise<Recipient | null> {
    const outcome = await this.client.call(
      GetUserProfileRpc,
      { userId },
      { idempotencyKey: this.ids.next().toString() },
    );
    if (
      outcome.kind === RpcOutcomeKind.BusinessError &&
      outcome.code === IdentityErrorCode.UserNotFound
    ) {
      return null;
    }
    if (outcome.kind !== RpcOutcomeKind.Success) {
      throw new IdentityUnavailableError(GetUserProfileRpc.id, outcome.kind);
    }
    const profile = outcome.value;
    return {
      ref: { userId: profile.id, homeTenantId: profile.homeTenantId },
      email: profile.email,
      locale: profile.locale,
      displayName: profile.displayName,
    };
  }
}
