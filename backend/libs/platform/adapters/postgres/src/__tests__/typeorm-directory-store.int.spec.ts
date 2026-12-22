import { PersistenceErrorCode } from '@platform/persistence';
import { ContainerRuntime, FixedClock } from '@platform/kernel/test-utils';
import {
  DirectoryWriteResult,
  ShardRegistrationOutcome,
  ShardingErrorCode,
  TenantStatus,
} from '@platform/sharding';
import {
  PlacementBuilder,
  runDirectoryStoreContract,
} from '@platform/sharding/test-utils';
import { TypeOrmDirectoryStore } from '../stores/typeorm-directory-store.ts';
import { PlatformTestDatabase } from './utils/index.ts';

jest.setTimeout(180_000);

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('TypeOrmDirectoryStore over PostgreSQL', () => {
  const database = new PlatformTestDatabase();
  const tenantA = PlatformTestDatabase.TENANT_A;
  const tenantB = PlatformTestDatabase.TENANT_B;

  beforeAll(async () => {
    await database.start();
  });

  afterAll(async () => {
    await database.stop();
  });

  beforeEach(async () => {
    await database.truncateAll();
  });

  function directory(options: { readPrimary?: boolean } = {}) {
    return new TypeOrmDirectoryStore(
      database.catalogManagers,
      new FixedClock(),
      options,
    );
  }

  describe('contract', () => {
    runDirectoryStoreContract('TypeOrmDirectoryStore contract', async () => {
      await database.truncateAll();
      const store = directory();
      return {
        store,
        writer: store,
        seedInstance: (shard, instance) => store.setInstance(shard, instance),
      };
    });
  });

  describe('when two dedicated placements claim the same empty shard', () => {
    it('writes one and rejects the other with ShardTaken', async () => {
      const store = directory();
      const first = PlacementBuilder.aPlacement()
        .withTenantId(tenantA)
        .withShardGroup('shard-1')
        .dedicated()
        .build();
      const second = PlacementBuilder.aPlacement()
        .withTenantId(tenantB)
        .withShardGroup('shard-1')
        .dedicated()
        .build();

      const results = await Promise.all([
        store.putPlacement(first, undefined),
        store.putPlacement(second, undefined),
      ]);

      expect(
        results.filter((r) => r === DirectoryWriteResult.Written),
      ).toHaveLength(1);
      expect(results).toContain(DirectoryWriteResult.ShardTaken);
    });
  });

  describe('listShardLocations', () => {
    it('returns the locations ordered by logical shard', async () => {
      const store = directory();
      await store.setInstance('shard-b', 'inst-2');
      await store.setInstance('shard-a', 'inst-1');

      await expect(store.listShardLocations()).resolves.toEqual([
        { logicalShard: 'shard-a', instance: 'inst-1' },
        { logicalShard: 'shard-b', instance: 'inst-2' },
      ]);
    });
  });

  describe('register', () => {
    it('inserts a shard the directory does not hold', async () => {
      const store = directory();

      await expect(store.register('shard-a', 'inst-1')).resolves.toEqual({
        logicalShard: 'shard-a',
        declared: 'inst-1',
        stored: 'inst-1',
        outcome: ShardRegistrationOutcome.Registered,
      });
      await expect(store.getInstance('shard-a')).resolves.toBe('inst-1');
    });

    it('changes nothing when the shard already names the declared instance', async () => {
      const store = directory();
      await store.register('shard-a', 'inst-1');

      await expect(store.register('shard-a', 'inst-1')).resolves.toMatchObject({
        outcome: ShardRegistrationOutcome.Present,
        stored: 'inst-1',
      });
    });

    it('keeps a row that names another instance and reports the conflict', async () => {
      const store = directory();
      await store.setInstance('shard-a', 'inst-2');

      await expect(store.register('shard-a', 'inst-1')).resolves.toEqual({
        logicalShard: 'shard-a',
        declared: 'inst-1',
        stored: 'inst-2',
        outcome: ShardRegistrationOutcome.Conflict,
      });
      await expect(store.getInstance('shard-a')).resolves.toBe('inst-2');
    });

    it('rejects an empty instance', async () => {
      await expect(directory().register('shard-a', '')).rejects.toMatchObject({
        code: PersistenceErrorCode.InvalidConfig,
      });
    });
  });

  describe('relocate', () => {
    it('points the shard at the new instance while it still names the expected one', async () => {
      const store = directory();
      await store.setInstance('shard-a', 'inst-1');

      await expect(store.relocate('shard-a', 'inst-1', 'inst-2')).resolves.toBe(
        true,
      );
      await expect(store.getInstance('shard-a')).resolves.toBe('inst-2');
    });

    it('changes nothing when the shard names another instance or is unknown', async () => {
      const store = directory();
      await store.setInstance('shard-a', 'inst-3');

      await expect(store.relocate('shard-a', 'inst-1', 'inst-2')).resolves.toBe(
        false,
      );
      await expect(store.relocate('shard-b', 'inst-1', 'inst-2')).resolves.toBe(
        false,
      );
      await expect(store.getInstance('shard-a')).resolves.toBe('inst-3');
      await expect(store.getInstance('shard-b')).resolves.toBeNull();
    });
  });

  describe('with readPrimary', () => {
    it('reads what was just written', async () => {
      const store = directory({ readPrimary: true });
      await store.setInstance('shard-a', 'inst-1');

      await expect(store.getInstance('shard-a')).resolves.toBe('inst-1');
    });
  });

  describe('when the input is invalid', () => {
    it('listPlacements rejects an empty region', async () => {
      await expect(directory().listPlacements('')).rejects.toMatchObject({
        code: PersistenceErrorCode.InvalidConfig,
      });
    });

    it('putPlacement rejects a version that does not follow expectedVersion', async () => {
      const placement = PlacementBuilder.aPlacement()
        .withTenantId(tenantA)
        .withVersion(5)
        .build();

      await expect(
        directory().putPlacement(placement, undefined),
      ).rejects.toMatchObject({
        code: ShardingErrorCode.InvalidConfiguration,
      });
    });

    it('putPlacement reports a stored placement that is not expected as a conflict', async () => {
      const store = directory();
      const first = PlacementBuilder.aPlacement()
        .withTenantId(tenantA)
        .withShardGroup('shard-1')
        .build();
      await store.putPlacement(first, undefined);

      await expect(
        store.putPlacement(
          PlacementBuilder.aPlacement()
            .withTenantId(tenantA)
            .withShardGroup('shard-1')
            .withStatus(TenantStatus.Migrating)
            .build(),
          undefined,
        ),
      ).resolves.toBe(DirectoryWriteResult.VersionConflict);
    });
  });
});
