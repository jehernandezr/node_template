import { ContainerRuntime } from '@platform/kernel/test-utils';
import { SessionSetting } from '@platform/persistence';
import { ShardedTestDatabase } from '@platform/persistence/test-utils';
import { DataSource } from 'typeorm';
import {
  platformSagaShardEntities,
  platformSagaShardMigrations,
} from '../platform-saga-shard-entities.js';
import { BackfillSagaStepCallId1795000000004 } from '../migrations/1795000000004-backfill-saga-step-call-id.migration.js';
import { SagaTestDatabase } from './utils/saga-test-database.js';

jest.setTimeout(180_000);

const INSERT_ROW = `INSERT INTO "saga"."instances" ("id", "tenant_id", "type", "status", "current_step", "direction", "version", "attempts", "input_digest", "created_at", "updated_at")
  VALUES ('0193f1c2-0000-7000-8000-0000000000e1', '${ShardedTestDatabase.TENANT_A}', 'test', $1, 0, 'forward', 0, 0, 'digest', now(), now())`;

new ContainerRuntime(process.env).describeIfAvailable(
  'saga schema in the shard',
  () => {
    const saga = new SagaTestDatabase();
    const location = {
      logicalShard: ShardedTestDatabase.SHARD_A,
      instance: ShardedTestDatabase.INSTANCE,
    };

    beforeAll(async () => {
      await saga.db.start();
      await saga.db.migrate();
    });

    afterAll(async () => {
      await saga.db.stop();
    });

    async function shardA(): Promise<DataSource> {
      return saga.db.sources.get(location);
    }

    it('(a) the entities match the migrated schema: no pending statements', async () => {
      const source = await shardA();
      const dataSource = new DataSource({
        ...source.options,
        entities: [...platformSagaShardEntities],
        migrations: [],
        synchronize: false,
      } as never);
      await dataSource.initialize();
      try {
        const pending = await dataSource.driver.createSchemaBuilder().log();

        expect(pending.upQueries.map((q) => q.query)).toEqual([]);
      } finally {
        await dataSource.destroy();
      }
    });

    it('(b) the three partial indexes exist with their predicate', async () => {
      const source = await shardA();
      const rows: { indexname: string; indexdef: string }[] =
        await source.query(
          `SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = 'saga' AND tablename = 'instances'`,
        );
      const byName = new Map(rows.map((row) => [row.indexname, row.indexdef]));

      expect(byName.get('saga_instances_tenant_key_uq')).toMatch(
        /UNIQUE INDEX.*\(tenant_id, idempotency_key\).*WHERE \(idempotency_key IS NOT NULL\)/,
      );
      expect(byName.get('saga_instances_open_idx')).toMatch(
        /WHERE .*running.*compensating.*suspended/,
      );
      expect(byName.get('saga_instances_purge_idx')).toMatch(
        /WHERE .*completed.*compensated/,
      );
    });

    it('(c) the status CHECK rejects an invalid status', async () => {
      const source = await shardA();

      await expect(
        source.query(INSERT_ROW, ['does-not-exist']),
      ).rejects.toThrow(/saga_instances_status_check/);
    });

    it('(e) the backfill copies operation_id into call_id under row security', async () => {
      const source = await shardA();
      const sagaId = '0193f1c2-0000-7000-8000-0000000000e5';
      const writer = source.createQueryRunner();
      try {
        await writer.query(
          `SELECT set_config('${SessionSetting.Maintenance}', 'on', false)`,
        );
        await writer.query(
          `INSERT INTO "saga"."instances" ("id", "tenant_id", "type", "status", "current_step", "direction", "version", "attempts", "input_digest", "created_at", "updated_at")
           VALUES ($1, '${ShardedTestDatabase.TENANT_A}', 'test', 'running', 0, 'forward', 0, 0, 'digest', now(), now())`,
          [sagaId],
        );
        await writer.query(
          `INSERT INTO "saga"."step_log" ("saga_id", "step_index", "direction", "operation_id", "status", "idempotency_key", "started_at")
           VALUES ($1, 0, 'forward', 'billing.accounts.open.v1', 'succeeded', $2, now())`,
          [sagaId, `${sagaId}:0:forward`],
        );
      } finally {
        await writer.release();
      }

      const migrator = source.createQueryRunner();
      try {
        await new BackfillSagaStepCallId1795000000004().up(migrator);
      } finally {
        await migrator.release();
      }

      const reader = source.createQueryRunner();
      try {
        await reader.query(
          `SELECT set_config('${SessionSetting.Maintenance}', 'on', false)`,
        );
        const rows: { call_id: string | null }[] = await reader.query(
          'SELECT "call_id" FROM "saga"."step_log" WHERE "saga_id" = $1',
          [sagaId],
        );

        expect(rows).toEqual([{ call_id: 'billing.accounts.open.v1' }]);
      } finally {
        await reader.release();
      }
    });

    it('(d) reverting and reapplying the saga migrations leaves the schema unchanged', async () => {
      const source = await shardA();
      const migrations = platformSagaShardMigrations.map(
        (Migration) => new Migration(),
      );
      const queryRunner = source.createQueryRunner();
      try {
        for (const migration of [...migrations].reverse()) {
          await migration.down(queryRunner);
        }
        for (const migration of migrations) {
          await migration.up(queryRunner);
        }
      } finally {
        await queryRunner.release();
      }
      const dataSource = new DataSource({
        ...source.options,
        entities: [...platformSagaShardEntities],
        migrations: [],
        synchronize: false,
      } as never);
      await dataSource.initialize();
      try {
        const pending = await dataSource.driver.createSchemaBuilder().log();

        expect(pending.upQueries.map((q) => q.query)).toEqual([]);
      } finally {
        await dataSource.destroy();
      }
    });
  },
);
