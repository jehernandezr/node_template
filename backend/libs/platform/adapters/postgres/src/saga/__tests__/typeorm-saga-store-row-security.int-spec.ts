import { ContainerRuntime } from '@platform/kernel/test-utils';
import { ShardedTestDatabase } from '@platform/persistence/test-utils';
import { SagaStatus } from '@platform/saga';
import {
  runSagaStoreContract,
  SagaInstanceBuilder,
} from '@platform/saga/test-utils';
import type { TypeOrmSagaStore } from '../typeorm-saga-store.js';
import { SagaTestDatabase } from './utils/saga-test-database.js';

jest.setTimeout(180_000);

const ID_A = '0193f1c2-0000-7000-8000-0000000000e1';
const ID_B = '0193f1c2-0000-7000-8000-0000000000e2';

new ContainerRuntime(process.env).describeIfAvailable(
  'TypeOrmSagaStore under row security of the saga tables',
  () => {
    const saga = new SagaTestDatabase(true);
    const db = saga.db;
    let store: TypeOrmSagaStore;

    const truncate = async (): Promise<void> => {
      await db.acrossShards.run(({ dataSource }) =>
        dataSource.query('TRUNCATE "saga"."step_log", "saga"."instances"'),
      );
    };

    beforeAll(async () => {
      await db.start();
      await db.migrate();
      store = saga.createStore();
    });

    afterAll(async () => {
      await db.stop();
    });

    runSagaStoreContract('TypeOrmSagaStore under row security', async () => ({
      store,
      within: (body) => db.runAs(ShardedTestDatabase.TENANT_A, body),
      reset: truncate,
    }));

    describe('the policies', () => {
      beforeEach(truncate);

      it('hide every saga from a session of the service role without a tenant', async () => {
        await db.runAs(ShardedTestDatabase.TENANT_A, () =>
          store.create(SagaInstanceBuilder.aSaga().with({ id: ID_A }).build()),
        );
        const shard = await db.sources.get({
          logicalShard: db.shardA,
          instance: ShardedTestDatabase.INSTANCE,
        });

        const rows: { count: string }[] = await shard.query(
          'SELECT count(*)::text AS count FROM "saga"."instances"',
        );

        expect(rows).toEqual([{ count: '0' }]);
        await expect(
          db.runAs(ShardedTestDatabase.TENANT_A, () => store.get(ID_A)),
        ).resolves.toMatchObject({ id: ID_A });
      });

      it('let recovery find the sagas of every tenant on every shard', async () => {
        await db.runAs(ShardedTestDatabase.TENANT_A, () =>
          store.create(SagaInstanceBuilder.aSaga().with({ id: ID_A }).build()),
        );
        await db.runAs(ShardedTestDatabase.TENANT_B, () =>
          store.create(SagaInstanceBuilder.aSaga().with({ id: ID_B }).build()),
        );

        const recoverable = await store.findRecoverable(
          new Date(SagaInstanceBuilder.NOW.getTime() + 60_000),
          10,
        );

        expect(recoverable.map(({ id }) => id).sort()).toEqual([ID_A, ID_B]);
        expect(
          recoverable.every(({ status }) => status === SagaStatus.Running),
        ).toBe(true);
      });
    });
  },
);
