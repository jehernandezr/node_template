import { Injectable } from '@nestjs/common';
import {
  DropPushTokenRpc,
  ListPushTargetsRpc,
  type PushTarget,
} from '@contracts/identity';
import type { UserRef } from '@contracts/platform';
import { InternalClient } from '@platform/internal-api';
import { IdGenerator } from '@platform/kernel';
import { RpcOutcomeKind } from '@platform/primitives';
import { PushTargetDirectory } from '../ports/push-target-directory.ts';
import { IdentityUnavailableError } from '../../../shared/errors/identity-unavailable.error.ts';

/** Push-enabled devices through `identity.devices.list-push-targets.v1`, and dead tokens dropped through `identity.devices.drop-push-token.v1`. */
@Injectable()
export class IdentityPushTargetDirectory extends PushTargetDirectory {
  constructor(
    private readonly client: InternalClient,
    private readonly ids: IdGenerator,
  ) {
    super();
  }

  /** @throws IdentityUnavailableError if identity does not respond: delivery is retried later. */
  override async targetsOf(user: UserRef): Promise<readonly PushTarget[]> {
    const outcome = await this.client.call(
      ListPushTargetsRpc,
      { user },
      {
        idempotencyKey: this.ids.next().toString(),
        tenantId: user.homeTenantId,
      },
    );
    if (outcome.kind !== RpcOutcomeKind.Success) {
      throw new IdentityUnavailableError(ListPushTargetsRpc.id, outcome.kind);
    }
    return outcome.value.targets;
  }

  /** @throws IdentityUnavailableError if identity does not respond. */
  override async forget(user: UserRef, target: PushTarget): Promise<void> {
    const outcome = await this.client.call(
      DropPushTokenRpc,
      { user, deviceId: target.deviceId, pushToken: target.pushToken },
      {
        idempotencyKey: this.ids.next().toString(),
        tenantId: user.homeTenantId,
      },
    );
    if (outcome.kind !== RpcOutcomeKind.Success) {
      throw new IdentityUnavailableError(DropPushTokenRpc.id, outcome.kind);
    }
  }
}
