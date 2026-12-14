import { FixedClock } from '@platform/kernel/test-utils';
import { ConsistentHashStrategy } from '../../sharding-strategy.ts';
import { InProcessDirectoryChannel } from '../../in-process-directory-channel.ts';
import { ShardAccess } from '../../model/shard-access.enum.ts';
import { ShardKey } from '../../model/shard-key.enum.ts';
import { ShardingErrorCode } from '../../errors/sharding-error-code.enum.ts';
import { TenantStatus } from '../../model/tenant-status.enum.ts';
import { ShardRouter } from '../../shard-router.ts';
import {
  InMemoryDirectoryStore,
  PlacementBuilder,
  TestTenants,
  runTenantWriteGateContract,
} from '../../__tests__/utils/index.ts';
import { DirectoryWriteGate } from '../directory-write-gate.ts';
import { PlacementTransition } from '../placement-transition.ts';

function directoryWithTwoTenants(): InMemoryDirectoryStore {
  const directory = new InMemoryDirectoryStore();
  directory.setInstance('shard-1', 'node-a');
  directory.setPlacement(PlacementBuilder.aPlacement().build());
  directory.setPlacement(
    PlacementBuilder.aPlacement().withTenantId(TestTenants.Two).build(),
  );
  return directory;
}

runTenantWriteGateContract('DirectoryWriteGate', {
  recordsMove: false,
  async create() {
    const directory = directoryWithTwoTenants();
    const router = new ShardRouter({
      strategy: new ConsistentHashStrategy(),
      clock: new FixedClock(),
      directory,
    });
    return new DirectoryWriteGate(
      router,
      new PlacementTransition(directory, router),
    );
  },
});

describe('DirectoryWriteGate', () => {
  it('marks the placement as migrating with a new version', async () => {
    const directory = directoryWithTwoTenants();
    const router = new ShardRouter({
      strategy: new ConsistentHashStrategy(),
      clock: new FixedClock(),
      directory,
    });
    const gate = new DirectoryWriteGate(
      router,
      new PlacementTransition(directory, router),
    );

    await gate.close(TestTenants.One);

    await expect(
      directory.readPlacement(TestTenants.One),
    ).resolves.toMatchObject({ status: TenantStatus.Migrating, version: 2 });
  });

  it('lets every process that listens to the directory see the gate closed at once', async () => {
    const directory = directoryWithTwoTenants();
    const channel = new InProcessDirectoryChannel();
    const writerRouter = new ShardRouter({
      strategy: new ConsistentHashStrategy(),
      clock: new FixedClock(),
      directory,
      changes: channel,
    });
    const otherRouter = new ShardRouter({
      strategy: new ConsistentHashStrategy(),
      clock: new FixedClock(),
      directory,
    });
    await otherRouter.listen(channel);
    await otherRouter.resolve({
      tenantId: TestTenants.One,
      keyKind: ShardKey.Tenant,
      access: ShardAccess.Write,
    });
    const gate = new DirectoryWriteGate(
      writerRouter,
      new PlacementTransition(directory, writerRouter),
    );
    const otherGate = new DirectoryWriteGate(
      otherRouter,
      new PlacementTransition(directory, otherRouter),
    );

    await gate.close(TestTenants.One);

    await expect(otherGate.isClosed(TestTenants.One)).resolves.toBe(true);
  });

  it('leaves the gate open for a tenant without a placement, which no move can hold', async () => {
    const directory = directoryWithTwoTenants();
    const router = new ShardRouter({
      strategy: new ConsistentHashStrategy(),
      clock: new FixedClock(),
      directory,
    });
    const gate = new DirectoryWriteGate(
      router,
      new PlacementTransition(directory, router),
    );

    await expect(gate.isClosed(TestTenants.Three)).resolves.toBe(false);
  });

  it('still fails on a tenant id the router refuses', async () => {
    const directory = directoryWithTwoTenants();
    const router = new ShardRouter({
      strategy: new ConsistentHashStrategy(),
      clock: new FixedClock(),
      directory,
    });
    const gate = new DirectoryWriteGate(
      router,
      new PlacementTransition(directory, router),
    );

    await expect(gate.isClosed('not-a-tenant')).rejects.toMatchObject({
      code: ShardingErrorCode.InvalidTenantId,
    });
  });
});
