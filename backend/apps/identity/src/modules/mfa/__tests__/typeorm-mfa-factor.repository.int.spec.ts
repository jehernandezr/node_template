import { DurationMs } from '@platform/kernel';
import { platformShardMigrations } from '@platform/adapters-postgres';
import {
  ContainerRuntime,
  FixedClock,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { AuthMethodReference } from '@contracts/identity';
import { PersistenceFeature } from '@platform/persistence';
import { ShardedTestDatabase } from '@platform/persistence/test-utils';
import { PlacementBuilder } from '@platform/sharding/test-utils';
import { IdentityEmailTemplate } from '../../../shared/enums/identity-email-template.enum.ts';
import { MfaRecoveryStatus, type MfaRecovery } from '../domain/mfa-recovery.ts';
import { MfaRecoveryEntity } from '../adapters/entities/mfa-recovery.entity.ts';
import { RecoveryCodeEntity } from '../adapters/entities/recovery-code.entity.ts';
import { TotpFactorEntity } from '../adapters/entities/totp-factor.entity.ts';
import { mfaShardMigrations } from '../adapters/migrations/index.ts';
import { TypeOrmMfaFactorRepository } from '../adapters/typeorm-mfa-factor.repository.ts';
import { GatedMfaFactorRepository } from './utils/gated-mfa-factor-repository.ts';
import { MfaHarness } from './utils/index.ts';

const NOW = new FixedClock().now();

let sequence = 0;
const recoveryOf = (userId: string): MfaRecovery => {
  sequence += 1;
  const suffix = sequence.toString(16).padStart(4, '0');
  return {
    id: MfaHarness.ids.next().toString(),
    userId,
    tokenHash: `digest-${suffix}`,
    requestedAt: NOW,
    availableAt: new Date(NOW.getTime() + DurationMs.Day),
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

    const forUser = (userId: string): TypeOrmMfaFactorRepository =>
      repository.forUser({
        userId,
        homeTenantId: ShardedTestDatabase.TENANT_A,
      });

    beforeAll(async () => {
      await database.start();
      await database.migrate();
      database.directory.setPlacement(
        PlacementBuilder.aPlacement()
          .withTenantId(MfaHarness.USER.homeTenantId)
          .withShardGroup(database.shardA)
          .build(),
      );
      repository = new TypeOrmMfaFactorRepository(
        database.kitFor(new PersistenceFeature({ entities })),
        new SequentialIdGenerator(),
      );
    });

    afterAll(async () => {
      await database.stop();
    });

    it('creates one recovery and sends one link when two starts of a user race, through the recovery lock', async () => {
      const harness = new MfaHarness();
      const recovery = harness.recoveryOver(
        new GatedMfaFactorRepository(
          database.kitFor(new PersistenceFeature({ entities })),
          new SequentialIdGenerator(),
        ),
        database.transactions,
      );
      const tokens = [
        await harness.pendingSignIn([AuthMethodReference.Password]),
        await harness.pendingSignIn([AuthMethodReference.Password]),
      ];

      const answers = await database.runAs(ShardedTestDatabase.TENANT_A, () =>
        Promise.all(tokens.map((token) => recovery.start(token))),
      );

      expect(answers[1]).toEqual(answers[0]);
      expect(
        harness.mailer.sent.filter(
          (email) => email.template === IdentityEmailTemplate.MfaRecoveryLink,
        ),
      ).toHaveLength(1);
      await expect(
        database.runAs(ShardedTestDatabase.TENANT_A, () =>
          repository
            .forUser(MfaHarness.USER)
            .countRecoveriesSince(
              MfaHarness.USER.userId,
              new Date(NOW.getTime() - DurationMs.Day),
            ),
        ),
      ).resolves.toBe(1);
    });

    it('deletes a recovery so it neither blocks a new one nor counts toward the next wait', async () => {
      const userId = MfaHarness.ids.next().toString();
      const discarded = recoveryOf(userId);
      await database.runAs(ShardedTestDatabase.TENANT_A, () =>
        forUser(userId).insertRecovery(discarded),
      );

      await database.runAs(ShardedTestDatabase.TENANT_A, () =>
        forUser(userId).deleteRecovery(userId, discarded.id),
      );

      await expect(
        database.runAs(ShardedTestDatabase.TENANT_A, () =>
          forUser(userId).countRecoveriesSince(
            userId,
            new Date(NOW.getTime() - DurationMs.Day),
          ),
        ),
      ).resolves.toBe(0);
      await expect(
        database.runAs(ShardedTestDatabase.TENANT_A, () =>
          forUser(userId).findPendingRecovery(userId),
        ),
      ).resolves.toBeNull();
    });
  },
);
