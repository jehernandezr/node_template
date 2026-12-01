import { platformShardMigrations } from '@platform/adapters-postgres';
import {
  ContainerRuntime,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { PersistenceFeature } from '@platform/persistence';
import { ShardedTestDatabase } from '@platform/persistence/test-utils';
import { ShardKey } from '@platform/sharding';
import { MfaRecoveryStatus, type MfaRecovery } from '../domain/mfa-recovery.js';
import { MfaRecoveryEntity } from '../infrastructure/persistence/entities/mfa-recovery.entity.js';
import { RecoveryCodeEntity } from '../infrastructure/persistence/entities/recovery-code.entity.js';
import { TotpFactorEntity } from '../infrastructure/persistence/entities/totp-factor.entity.js';
import { mfaShardMigrations } from '../infrastructure/persistence/migrations/index.js';
import { TypeOrmMfaFactorRepository } from '../infrastructure/persistence/typeorm-mfa-factor.repository.js';

const NOW = new Date('2026-11-30T10:00:00.000Z');
const DAY_MS = 24 * 60 * 60_000;

let sequence = 0;
const recoveryOf = (userId: string): MfaRecovery => {
  sequence += 1;
  const suffix = sequence.toString(16).padStart(4, '0');
  return {
    id: `0193f1c2-7c3a-7d2e-9a41-5b6c7d8e${suffix}`,
    userId,
    tokenHash: `digest-${suffix}`,
    requestedAt: NOW,
    availableAt: new Date(NOW.getTime() + DAY_MS),
    status: MfaRecoveryStatus.Pending,
  };
};

new ContainerRuntime(process.env).describeIfAvailable(
  'TypeOrmMfaFactorRepository over PostgreSQL',
  () => {
    jest.setTimeout(180_000);
    const entities = [TotpFactorEntity, RecoveryCodeEntity, MfaRecoveryEntity];
    const database = new ShardedTestDatabase({
      shard: {
        entities,
        migrations: [...platformShardMigrations, ...mfaShardMigrations],
      },
      catalog: { entities: [], migrations: [] },
    });
    let repository: TypeOrmMfaFactorRepository;

    const inUserShard = <T>(userId: string, fn: () => Promise<T>): Promise<T> =>
      database.runAs(ShardedTestDatabase.TENANT_A, () =>
        database.scope.run(
          {
            tenantId: ShardedTestDatabase.TENANT_A,
            keyKind: ShardKey.User,
            keyValue: userId,
          },
          fn,
        ),
      );

    beforeAll(async () => {
      await database.start();
      await database.migrate();
      repository = new TypeOrmMfaFactorRepository(
        database.kitFor(
          new PersistenceFeature({ key: ShardKey.User, entities }),
        ),
        new SequentialIdGenerator(),
      );
    });

    afterAll(async () => {
      await database.stop();
    });

    it('stores one pending recovery per user when two starts race and keeps the one stored', async () => {
      const userId = '0193f1c2-7c3a-7d2e-9a41-5b6c7d8e9b01';
      const racing = [recoveryOf(userId), recoveryOf(userId)];

      const stored = await Promise.all(
        racing.map((recovery) =>
          inUserShard(userId, () => repository.insertRecovery(recovery)),
        ),
      );
      const late = await inUserShard(userId, () =>
        repository.insertRecovery(recoveryOf(userId)),
      );

      expect([...stored].sort()).toEqual([false, true]);
      expect(late).toBe(false);
      await expect(
        inUserShard(userId, () => repository.findPendingRecovery(userId)),
      ).resolves.toMatchObject({ id: racing[stored.indexOf(true)]?.id });
      await expect(
        inUserShard(userId, () =>
          repository.countRecoveriesSince(userId, new Date(0)),
        ),
      ).resolves.toBe(1);
    });

    it('stores a new pending recovery once the previous one is no longer pending', async () => {
      const userId = '0193f1c2-7c3a-7d2e-9a41-5b6c7d8e9b02';
      const first = recoveryOf(userId);
      await inUserShard(userId, () => repository.insertRecovery(first));
      await inUserShard(userId, () =>
        repository.cancelPendingRecoveries(userId),
      );

      await expect(
        inUserShard(userId, () =>
          repository.insertRecovery(recoveryOf(userId)),
        ),
      ).resolves.toBe(true);
    });

    it('ignores only the pending recovery conflict and rejects a repeated id', async () => {
      const userId = '0193f1c2-7c3a-7d2e-9a41-5b6c7d8e9b03';
      const other = '0193f1c2-7c3a-7d2e-9a41-5b6c7d8e9b04';
      const first = recoveryOf(userId);
      await inUserShard(userId, () => repository.insertRecovery(first));

      await expect(
        inUserShard(other, () =>
          repository.insertRecovery({ ...recoveryOf(other), id: first.id }),
        ),
      ).rejects.toThrow(/mfa_recoveries_pkey/);
    });

    it('deletes a recovery so it neither blocks a new one nor counts toward the next wait', async () => {
      const userId = '0193f1c2-7c3a-7d2e-9a41-5b6c7d8e9b05';
      const discarded = recoveryOf(userId);
      await inUserShard(userId, () => repository.insertRecovery(discarded));

      await inUserShard(userId, () =>
        repository.deleteRecovery(userId, discarded.id),
      );

      await expect(
        inUserShard(userId, () =>
          repository.countRecoveriesSince(userId, new Date(0)),
        ),
      ).resolves.toBe(0);
      await expect(
        inUserShard(userId, () =>
          repository.insertRecovery(recoveryOf(userId)),
        ),
      ).resolves.toBe(true);
    });
  },
);
