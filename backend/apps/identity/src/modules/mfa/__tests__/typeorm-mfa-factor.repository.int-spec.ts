import { DurationMs } from '@platform/kernel';
import { platformShardMigrations } from '@platform/adapters-postgres';
import {
  ContainerRuntime,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { AuthMethodReference } from '@contracts/identity';
import {
  Redactor,
  RequestContextStore,
  Tracing,
} from '@platform/observability';
import { PersistenceFeature, ShardScopes } from '@platform/persistence';
import { ShardedTestDatabase } from '@platform/persistence/test-utils';
import { ShardKey } from '@platform/sharding';
import { PlacementBuilder } from '@platform/sharding/test-utils';
import { IdentityEmailTemplate } from '../../../shared/enums/identity-email-template.enum.js';
import { MfaRecoveryStatus, type MfaRecovery } from '../domain/mfa-recovery.js';
import { MfaRecoveryEntity } from '../infrastructure/persistence/entities/mfa-recovery.entity.js';
import { RecoveryCodeEntity } from '../infrastructure/persistence/entities/recovery-code.entity.js';
import { TotpFactorEntity } from '../infrastructure/persistence/entities/totp-factor.entity.js';
import { mfaShardMigrations } from '../infrastructure/persistence/migrations/index.js';
import { TypeOrmMfaFactorRepository } from '../infrastructure/persistence/typeorm-mfa-factor.repository.js';
import { GatedMfaFactorRepository } from './utils/gated-mfa-factor-repository.js';
import { MfaHarness } from './utils/index.js';

const NOW = new Date('2026-11-30T10:00:00.000Z');

let sequence = 0;
const recoveryOf = (userId: string): MfaRecovery => {
  sequence += 1;
  const suffix = sequence.toString(16).padStart(4, '0');
  return {
    id: `0193f1c2-7c3a-7d2e-9a41-5b6c7d8e${suffix}`,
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
      database.directory.setPlacement(
        PlacementBuilder.aPlacement()
          .withTenantId(MfaHarness.USER.homeTenantId)
          .withShardGroup(database.shardA)
          .build(),
      );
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

    it('creates one recovery and sends one link when two starts of a user race, through the recovery lock', async () => {
      const harness = new MfaHarness();
      const scopes = new ShardScopes(
        database.scope,
        new RequestContextStore(new Tracing(new Redactor())),
      );
      const recovery = harness.recoveryOver(
        new GatedMfaFactorRepository(
          database.kitFor(
            new PersistenceFeature({ key: ShardKey.User, entities }),
          ),
          new SequentialIdGenerator(),
        ),
        scopes,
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
          scopes.inUserShard(MfaHarness.USER, () =>
            repository.countRecoveriesSince(
              MfaHarness.USER.userId,
              new Date(0),
            ),
          ),
        ),
      ).resolves.toBe(1);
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
        inUserShard(userId, () => repository.findPendingRecovery(userId)),
      ).resolves.toBeUndefined();
    });
  },
);
