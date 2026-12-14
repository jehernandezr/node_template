import { DurationMs } from '@platform/kernel';
import {
  ContainerRuntime,
  FixedClock,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import {
  TenantMaintenanceSession,
  TenantWriteFence,
} from '@platform/persistence';
import { ShardedTestDatabase } from '@platform/persistence/test-utils';
import { TypeOrmUserErasures } from '../stores/typeorm-user-erasures.ts';
import { PlatformTestDatabase } from './utils/platform-test-database.ts';

const ids = new SequentialIdGenerator();

jest.setTimeout(180_000);

const ANA = {
  userId: ids.next().toString(),
  homeTenantId: PlatformTestDatabase.TENANT_A,
};
const BETO = {
  userId: ids.next().toString(),
  homeTenantId: PlatformTestDatabase.TENANT_B,
};

new ContainerRuntime(process.env).describeIfAvailable(
  'TypeOrmUserErasures',
  () => {
    const platform = new PlatformTestDatabase();
    let erasures: TypeOrmUserErasures;

    const marksIn = async (shard: string): Promise<string[]> => {
      const source = await platform.db.sources.get({
        logicalShard: shard,
        instance: ShardedTestDatabase.INSTANCE,
      });
      const rows: { user_id: string }[] = await source.query(
        'SELECT user_id FROM user_erasures ORDER BY user_id',
      );
      return rows.map((row) => row.user_id);
    };

    beforeAll(async () => {
      await platform.start();
      erasures = new TypeOrmUserErasures(
        platform.db.acrossShards,
        new TenantMaintenanceSession(
          new TenantWriteFence(),
          platform.db.acrossShards,
        ),
        platform.db.provider,
      );
    });

    afterAll(async () => {
      await platform.stop();
    });

    it('marks a user in every shard once, keeping the first instant', async () => {
      const first = new FixedClock().now();

      await expect(erasures.mark(ANA, first)).resolves.toEqual(first);
      await expect(
        erasures.mark(ANA, new Date(first.getTime() + DurationMs.Day)),
      ).resolves.toEqual(first);

      await expect(marksIn(PlatformTestDatabase.SHARD_A)).resolves.toEqual([
        ANA.userId,
      ]);
      await expect(marksIn(PlatformTestDatabase.SHARD_B)).resolves.toEqual([
        ANA.userId,
      ]);
    });

    it('tells whether a user is marked, in the shard of its home tenant', async () => {
      await expect(erasures.isErased(ANA)).resolves.toBe(true);
      await expect(erasures.isErased(BETO)).resolves.toBe(false);
    });

    it('tells which users of a read are marked, in the shard of that read', async () => {
      const source = await platform.db.sources.get({
        logicalShard: PlatformTestDatabase.SHARD_B,
        instance: ShardedTestDatabase.INSTANCE,
      });

      await expect(
        erasures.erasedAmong(source.manager, [ANA.userId, BETO.userId, '']),
      ).resolves.toEqual(new Set([ANA.userId]));
    });

    it('lists each user marked before a cutoff once, with its home tenant', async () => {
      const start = new FixedClock().now().getTime();
      await erasures.mark(BETO, new Date(start + 4 * DurationMs.Day));

      await expect(
        erasures.dueBefore(new Date(start + 2 * DurationMs.Day)),
      ).resolves.toEqual([ANA]);
    });

    it('takes the mark away in every shard and tells whether there was one', async () => {
      await expect(erasures.unmark(ANA.userId)).resolves.toBe(true);
      await expect(erasures.unmark(ANA.userId)).resolves.toBe(false);

      await expect(marksIn(PlatformTestDatabase.SHARD_A)).resolves.toEqual([
        BETO.userId,
      ]);
      await expect(marksIn(PlatformTestDatabase.SHARD_B)).resolves.toEqual([
        BETO.userId,
      ]);
    });
  },
);
