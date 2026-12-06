import { Injectable } from '@nestjs/common';
import type { TenantDirectoryEntry } from '@contracts/platform';
import { InternalClient } from '@platform/internal-api';
import { IdGenerator } from '@platform/kernel';
import { CallOutcomeKind } from '@platform/primitives';
import { FollowerDirectoryUnavailableError } from '../../../shared/errors/follower-directory-unavailable.error.ts';
import { TenantDirectoryFollowers } from '../application/sagas/tenant-onboarding/tenant-directory-followers.ts';
import { FollowerDirectories } from '../ports/follower-directories.ts';

/** Places the tenant in each service's directory through its internal call, one after another. */
@Injectable()
export class InternalFollowerDirectories extends FollowerDirectories {
  constructor(
    private readonly client: InternalClient,
    private readonly ids: IdGenerator,
  ) {
    super();
  }

  override async place(entry: TenantDirectoryEntry): Promise<void> {
    for (const follower of TenantDirectoryFollowers.ALL) {
      const call = follower.tenantDirectoryPlace;
      const outcome = await this.client.call(call, entry, {
        idempotencyKey: this.ids.next().toString(),
      });
      if (outcome.kind !== CallOutcomeKind.Success) {
        throw new FollowerDirectoryUnavailableError(call.id, outcome.kind);
      }
    }
  }
}
