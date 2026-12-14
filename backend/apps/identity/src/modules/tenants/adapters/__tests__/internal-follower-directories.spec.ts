import { TENANT_DIRECTORY_FOLLOWERS } from '@contracts/sagas';
import type {
  TenantDirectoryAck,
  TenantDirectoryEntry,
  TenantDirectoryRpcs,
} from '@contracts/platform';
import { RpcHandler, type HandlerResult } from '@platform/internal-api';
import { InProcessInternalApi } from '@platform/internal-api/test-utils';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { RpcOutcome } from '@platform/primitives';
import { TenantMoveErrorCode } from '@platform/tenant-move';
import { FollowerDirectoryUnavailableError } from '../../../../shared/errors/follower-directory-unavailable.error.ts';
import { InternalFollowerDirectories } from '../internal-follower-directories.ts';

const testIds = new SequentialIdGenerator();

const ENTRY: TenantDirectoryEntry = {
  tenantId: testIds.next().toString(),
  region: 'eu',
  groups: ['shard_0', 'shard_1'],
  dedicated: false,
};

/** A service's directory: records what it receives, or rejects it if the test asks for it. */
class RecordingDirectory extends RpcHandler<
  TenantDirectoryRpcs['tenantDirectoryPlace']
> {
  readonly received: TenantDirectoryEntry[] = [];
  refuses = false;

  override async handle(
    input: TenantDirectoryEntry,
  ): Promise<HandlerResult<TenantDirectoryAck>> {
    if (this.refuses) {
      return {
        outcome: RpcOutcome.businessError(TenantMoveErrorCode.UnknownTarget),
      };
    }
    this.received.push(input);
    return { outcome: RpcOutcome.success({ tenantId: input.tenantId }) };
  }
}

const setup = () => {
  const ids = new SequentialIdGenerator();
  const calls = TENANT_DIRECTORY_FOLLOWERS.map(
    (follower) => follower.tenantDirectoryPlace,
  );
  const api = new InProcessInternalApi({
    clock: new FixedClock(),
    ids,
    calls: TENANT_DIRECTORY_FOLLOWERS.flatMap((follower) => [
      follower.tenantDirectoryPlace,
      follower.tenantDirectoryRemove,
    ]),
  });
  const directories = calls.map((call) => {
    const directory = new RecordingDirectory();
    api.router.register(call, directory);
    return directory;
  });
  return {
    directories,
    followers: new InternalFollowerDirectories(api.client, ids),
  };
};

describe('InternalFollowerDirectories', () => {
  it('places the tenant in the directory of every service', async () => {
    const { directories, followers } = setup();

    await followers.place(ENTRY);

    expect(directories.map((directory) => directory.received)).toEqual(
      directories.map(() => [ENTRY]),
    );
  });

  it('stops at the first service that does not confirm the placement', async () => {
    const { directories, followers } = setup();
    const [first, second, third] = directories;
    if (second !== undefined) {
      second.refuses = true;
    }

    await expect(followers.place(ENTRY)).rejects.toBeInstanceOf(
      FollowerDirectoryUnavailableError,
    );
    expect(first?.received).toEqual([ENTRY]);
    expect(third?.received).toEqual([]);
  });
});
