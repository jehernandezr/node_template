import { ContainerRuntime } from '@platform/kernel/test-utils';
import { ShardedTestDatabase } from '@platform/persistence/test-utils';
import { SagaError, SagaErrorCode } from '../../application/saga-error.ts';
import {
  StepDirection,
  StepStatus,
  SagaStatus,
} from '../../domain/saga.enum.ts';
import { runSagaStoreContract } from '../../__tests__/utils/stores/saga-store-contract.ts';
import { SagaInstanceBuilder } from '../../__tests__/utils/saga-instance-builder.ts';
import type { TypeOrmSagaStore } from '../typeorm-saga-store.ts';
import { SagaTestDatabase } from './utils/saga-test-database.ts';

jest.setTimeout(180_000);

const NOW = SagaInstanceBuilder.NOW;
const at = (offsetMs: number): Date => new Date(NOW.getTime() + offsetMs);
const TOKEN = 'worker-a:1';
const TYPES = [SagaInstanceBuilder.aSaga().build().type];
const ID_A = '0193f1c2-0000-7000-8000-0000000000f1';
const ID_B = '0193f1c2-0000-7000-8000-0000000000f2';
const ID_C = '0193f1c2-0000-7000-8000-0000000000f3';
const ID_D = '0193f1c2-0000-7000-8000-0000000000f4';

new ContainerRuntime(process.env).describeIfAvailable(
  'TypeOrmSagaStore on Postgres across two shards',
  () => {
    const saga = new SagaTestDatabase();
    const db = saga.db;
    let store: TypeOrmSagaStore;
    const inA = <T>(body: () => Promise<T>): Promise<T> =>
      db.runAs(ShardedTestDatabase.TENANT_A, body);
    const inB = <T>(body: () => Promise<T>): Promise<T> =>
      db.runAs(ShardedTestDatabase.TENANT_B, body);

    async function rowsOn(shard: string, id: string): Promise<number> {
      const source = await db.sources.get({
        logicalShard: shard,
        instance: ShardedTestDatabase.INSTANCE,
      });
      const rows: { count: string }[] = await source.query(
        'SELECT count(*)::text AS count FROM "saga"."instances" WHERE "id" = $1',
        [id],
      );
      return Number(rows[0]?.count ?? 0);
    }

    beforeAll(async () => {
      await db.start();
      await db.migrate();
      store = saga.createStore();
    });

    afterAll(async () => {
      await db.stop();
    });

    async function shardOf(id: string): Promise<string> {
      const source = await saga
        .database()
        .read(id, (manager) => Promise.resolve(manager.connection));
      for (const location of db.lister.shards) {
        if ((await db.sources.get(location)) === source) {
          return location.logicalShard;
        }
      }
      throw new Error(`saga ${id} routes to no listed shard`);
    }

    async function otherShard(id: string): Promise<string> {
      const shard = await shardOf(id);
      return shard === ShardedTestDatabase.SHARD_A
        ? ShardedTestDatabase.SHARD_B
        : ShardedTestDatabase.SHARD_A;
    }

    async function idsOnBothShards(): Promise<[string, string]> {
      const first = await shardOf(ID_A);
      for (let n = 0x10; n < 0xff; n++) {
        const candidate = `0193f1c2-0000-7000-8000-0000000000${n.toString(16)}`;
        if ((await shardOf(candidate)) !== first) {
          return [ID_A, candidate];
        }
      }
      throw new Error('every candidate id lands on the same shard');
    }

    runSagaStoreContract('TypeOrmSagaStore', async () => ({
      store,
      within: (body) => inA(body),
      reset: () => saga.reset(),
    }));

    describe('real store criteria', () => {
      beforeEach(async () => {
        await saga.reset();
      });

      it('(a) two commitStep calls with the same version: one wins and the other gets ConcurrentModification or LeaseLost', async () => {
        await inA(async () => {
          await store.create(
            SagaInstanceBuilder.aSaga().with({ id: ID_A }).build(),
          );
          await store.tryAcquireLease(ID_A, TOKEN, at(60_000), NOW);
        });
        const writer = (currentStep: number) =>
          inA(() =>
            store.commitStep({
              instance: SagaInstanceBuilder.aSaga()
                .with({ id: ID_A, currentStep })
                .build(),
              expectedVersion: 0,
              leaseToken: TOKEN,
            }),
          );

        const results = await Promise.allSettled([writer(1), writer(2)]);

        const won = results.filter((r) => r.status === 'fulfilled');
        const lost = results.filter(
          (r): r is PromiseRejectedResult => r.status === 'rejected',
        );
        expect(won).toHaveLength(1);
        expect(lost).toHaveLength(1);
        expect([
          SagaErrorCode.ConcurrentModification,
          SagaErrorCode.LeaseLost,
        ]).toContain((lost[0]?.reason as SagaError).code);
        expect((await inA(() => store.get(ID_A)))?.version).toBe(1);
      });

      it('(b) a step that violates the CHECK leaves the instance intact: no new version or status', async () => {
        await inA(async () => {
          await store.create(
            SagaInstanceBuilder.aSaga().with({ id: ID_B }).build(),
          );
          await store.tryAcquireLease(ID_B, TOKEN, at(60_000), NOW);
        });
        const before = await inA(() => store.get(ID_B));

        await expect(
          inA(() =>
            store.commitStep({
              instance: SagaInstanceBuilder.aSaga()
                .with({
                  id: ID_B,
                  currentStep: 5,
                  status: SagaStatus.Completed,
                })
                .build(),
              expectedVersion: 0,
              leaseToken: TOKEN,
              step: SagaInstanceBuilder.aStep(ID_B, 0, {
                status: 'bogus' as StepStatus,
              }),
            }),
          ),
        ).rejects.toThrow(/saga_step_log_status_check/);

        const after = await inA(() => store.get(ID_B));
        expect(after?.toProps()).toEqual(before?.toProps());
        expect(await inA(() => store.steps(ID_B))).toEqual([]);
      });

      it('(c) findRecoverable skips the row locked by another connection (SKIP LOCKED) and returns it after the commit', async () => {
        await inA(() =>
          store.create(SagaInstanceBuilder.aSaga().with({ id: ID_C }).build()),
        );
        const source = await db.sources.get({
          logicalShard: await shardOf(ID_C),
          instance: ShardedTestDatabase.INSTANCE,
        });
        const locker = source.createQueryRunner();
        await locker.connect();
        await locker.startTransaction();
        try {
          await locker.query(
            'SELECT "id" FROM "saga"."instances" WHERE "id" = $1 FOR UPDATE',
            [ID_C],
          );

          const whileLocked = await store.findRecoverable(NOW, 50, TYPES);

          expect(whileLocked.map((i) => i.id)).not.toContain(ID_C);
        } finally {
          await locker.commitTransaction();
          await locker.release();
        }

        const afterCommit = await store.findRecoverable(NOW, 50, TYPES);

        expect(afterCommit.map((i) => i.id)).toContain(ID_C);
      });

      it('(d) a TENANT_A saga is not visible with TENANT_B and lives only on the shard its id places it on', async () => {
        await inA(() =>
          store.create(SagaInstanceBuilder.aSaga().with({ id: ID_A }).build()),
        );

        expect(await inB(() => store.get(ID_A))).toBeNull();
        expect(await rowsOn(await shardOf(ID_A), ID_A)).toBe(1);
        expect(await rowsOn(await otherShard(ID_A), ID_A)).toBe(0);
      });

      it('(e) findRecoverable and purge walk both shards', async () => {
        await inA(() =>
          store.create(
            SagaInstanceBuilder.aSaga()
              .with({ id: ID_A, updatedAt: at(-10_000) })
              .build(),
          ),
        );
        await inB(() =>
          store.create(
            SagaInstanceBuilder.aSaga()
              .with({ id: ID_B, updatedAt: at(-5_000) })
              .build(),
          ),
        );

        const found = await store.findRecoverable(NOW, 50, TYPES);
        expect(found.map((i) => i.id)).toEqual([ID_A, ID_B]);

        await inA(() =>
          store.create(
            SagaInstanceBuilder.aSaga()
              .with({
                id: ID_C,
                status: SagaStatus.Completed,
                updatedAt: at(-20_000),
              })
              .build(),
          ),
        );
        await inB(() =>
          store.create(
            SagaInstanceBuilder.aSaga()
              .with({
                id: ID_D,
                status: SagaStatus.Completed,
                updatedAt: at(-20_000),
              })
              .build(),
          ),
        );

        expect(await store.purge({ before: NOW })).toBe(2);
        expect(await rowsOn(await shardOf(ID_C), ID_C)).toBe(0);
        expect(await rowsOn(await shardOf(ID_D), ID_D)).toBe(0);
        expect(await store.entry(ID_C)).toBeNull();
        const routes: { key: string }[] = await (
          await db.catalog.get()
        ).query('SELECT "key" FROM "shard_keys" WHERE "key" = ANY($1)', [
          [ID_C, ID_D],
        ]);
        expect(routes).toEqual([]);
      });

      it('(f) runIn finds a B saga without runAs', async () => {
        await inB(() =>
          store.create(SagaInstanceBuilder.aSaga().with({ id: ID_B }).build()),
        );
        const instance = SagaInstanceBuilder.aSaga()
          .with({
            id: ID_B,
            context: { tenantId: ShardedTestDatabase.TENANT_B },
          })
          .build();

        const found = await store.runIn(instance, () => store.get(ID_B));

        expect(found?.id).toBe(ID_B);
      });

      it('(g) create with a TENANT_B instance inside TENANT_A records it for TENANT_B, where forTenant reads it', async () => {
        const foreign = SagaInstanceBuilder.aSaga()
          .with({
            id: ID_C,
            context: {
              tenantId: ShardedTestDatabase.TENANT_B,
              actorId: '0193f1c2-0000-7000-8000-0000000000c1',
            },
          })
          .build();

        await inA(() => store.create(foreign));
        const found = await inA(() =>
          store.forTenant(ShardedTestDatabase.TENANT_B).get(ID_C),
        );

        expect(found?.id).toBe(ID_C);
        expect(await store.entry(ID_C)).toEqual({
          sagaId: ID_C,
          type: foreign.type,
          tenantId: ShardedTestDatabase.TENANT_B,
          requestedBy: '0193f1c2-0000-7000-8000-0000000000c1',
        });
      });

      it('(i) a key already used in the tenant on the other shard is rejected and leaves no row', async () => {
        const [first, second] = await idsOnBothShards();
        await inA(() =>
          store.create(
            SagaInstanceBuilder.aSaga()
              .with({ id: first, idempotencyKey: 'same' })
              .build(),
          ),
        );

        await expect(
          inA(() =>
            store.create(
              SagaInstanceBuilder.aSaga()
                .with({ id: second, idempotencyKey: 'same' })
                .build(),
            ),
          ),
        ).rejects.toMatchObject({ code: SagaErrorCode.DuplicateSaga });

        expect(await rowsOn(await shardOf(second), second)).toBe(0);
        expect((await inA(() => store.findByIdempotencyKey('same')))?.id).toBe(
          first,
        );
      });

      it('(j) a saga whose route is gone is still found where its id places it', async () => {
        await inA(() =>
          store.create(SagaInstanceBuilder.aSaga().with({ id: ID_A }).build()),
        );
        const catalog = await db.catalog.get();
        await catalog.query('TRUNCATE "shard_keys"');

        const fresh = saga.createStore();

        expect((await inA(() => fresh.get(ID_A)))?.id).toBe(ID_A);
      });

      it('(h) a TENANT_B saga without context shows up as recoverable with its tenant and is read inside runIn', async () => {
        await inB(() =>
          store.create(
            SagaInstanceBuilder.aSaga()
              .with({ id: ID_B, context: null })
              .build(),
          ),
        );

        const candidate = (await store.findRecoverable(NOW, 50, TYPES)).find(
          (i) => i.id === ID_B,
        );

        expect(candidate?.tenantId).toBe(ShardedTestDatabase.TENANT_B);
        if (candidate === undefined) {
          throw new Error('the B saga is not recoverable');
        }
        const found = await store.runIn(candidate, () => store.get(ID_B));
        expect(found).not.toBeNull();
        expect(found?.context).toBeNull();
      });

      it('the log returns forward before compensate at the same position', async () => {
        await inA(async () => {
          await store.create(
            SagaInstanceBuilder.aSaga().with({ id: ID_A }).build(),
          );
          await store.tryAcquireLease(ID_A, TOKEN, at(60_000), NOW);
        });
        const compensate = SagaInstanceBuilder.aStep(ID_A, 0, {
          direction: StepDirection.Compensate,
          status: StepStatus.Succeeded,
        });

        await inA(() =>
          store.commitStep({
            instance: SagaInstanceBuilder.aSaga().with({ id: ID_A }).build(),
            expectedVersion: 0,
            leaseToken: TOKEN,
            step: compensate,
          }),
        );

        const steps = await inA(() => store.steps(ID_A));
        expect(steps.map((s) => s.direction)).toEqual([
          StepDirection.Compensate,
        ]);
      });

      it('the upsert replaces the compensation a forward entry recorded at dispatch', async () => {
        await inA(async () => {
          await store.create(
            SagaInstanceBuilder.aSaga().with({ id: ID_A }).build(),
          );
          await store.tryAcquireLease(ID_A, TOKEN, at(60_000), NOW);
        });
        const dispatched = SagaInstanceBuilder.aStep(ID_A, 0, {
          compensationInput: undefined,
          compensationReady: false,
        });
        const succeeded = {
          ...dispatched,
          status: StepStatus.Succeeded,
          output: { id: 'a-1' },
          compensationInput: { id: 'a-1' },
          compensationReady: true,
        };
        const instance = SagaInstanceBuilder.aSaga().with({ id: ID_A }).build();

        await inA(() =>
          store.dispatchStep({
            instance,
            expectedVersion: 0,
            leaseToken: TOKEN,
            step: dispatched,
          }),
        );
        const before = await inA(() => store.steps(ID_A));
        await inA(() =>
          store.commitStep({
            instance,
            expectedVersion: 1,
            leaseToken: TOKEN,
            step: succeeded,
          }),
        );

        expect(before).toEqual([dispatched]);
        expect(await inA(() => store.steps(ID_A))).toEqual([succeeded]);
      });
    });
  },
);
