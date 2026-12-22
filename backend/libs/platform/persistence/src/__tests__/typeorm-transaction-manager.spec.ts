import { PersistenceErrorCode } from '../errors/persistence-error-code.enum.ts';
import type { DataSource, QueryRunner, ReplicationMode } from 'typeorm';
import { IsolationLevel } from '@platform/kernel';
import { LogLevel } from '@platform/observability';
import { ShardingErrorCode } from '@platform/sharding';
import { DataSourceFactory } from '../ports/data-source-factory.ts';
import type { DatabaseTarget } from '../model/database-target.ts';
import { ManagerIntent } from '../model/manager-intent.enum.ts';
import type { ShardTarget } from '../model/shard-target.ts';
import { ShardDataSources } from '../shard-data-sources.ts';
import { ShardResolver } from '../shard-resolver.ts';
import { ShardTargets } from '../shard-targets.ts';
import { TypeOrmTransactionManager } from '../typeorm-transaction-manager.ts';
import { StubDataSource } from './utils/doubles/stub-data-source.ts';
import { StubQueryRunner } from './utils/doubles/stub-query-runner.ts';
import { StubShardedLayer } from './utils/doubles/stub-sharded-layer.ts';

const TENANT_A = StubShardedLayer.TENANT_A;
const TENANT_B = StubShardedLayer.TENANT_B;
const SHARD_A = StubShardedLayer.SHARD_A;
const SHARD_B = StubShardedLayer.SHARD_B;
const TRACE_ID = '0193f1c2000070008000000000000001';
const TARGET_A = ShardTargets.tenant(TENANT_A);
const TARGET_B = ShardTargets.tenant(TENANT_B);

/** `DataSource` that makes the commit, or the release, of each runner it creates fail. */
class CommitFailingDataSource extends StubDataSource {
  constructor(
    database: string,
    private readonly failing: 'commit' | 'release',
  ) {
    super(database);
  }

  override createQueryRunner(mode: ReplicationMode = 'master'): QueryRunner {
    const runner = super.createQueryRunner(mode);
    if (runner instanceof StubQueryRunner) {
      runner.failOnCommit = this.failing === 'commit';
      runner.failOnRelease = this.failing === 'release';
    }
    return runner;
  }
}

class CommitFailingFactory extends DataSourceFactory {
  readonly created: CommitFailingDataSource[] = [];

  constructor(private readonly failing: 'commit' | 'release' = 'commit') {
    super();
  }

  override create(target: DatabaseTarget): DataSource {
    const dataSource = new CommitFailingDataSource(
      target.database,
      this.failing,
    );
    this.created.push(dataSource);
    return dataSource;
  }
}

/** The four session variables the layer sets when a statement binds a transaction in the `asTenant` context. */
function sessionCalls(tenantId: string): string[] {
  return [
    `query SELECT set_config($1, $2, true) ${JSON.stringify(['app.actor_id', 'stub-actor'])}`,
    `query SELECT set_config($1, $2, true) ${JSON.stringify(['app.actor_type', 'user'])}`,
    `query SELECT set_config($1, $2, true) ${JSON.stringify(['app.tenant_id', tenantId])}`,
    `query SELECT set_config($1, $2, true) ${JSON.stringify(['app.trace_id', TRACE_ID])}`,
  ];
}

function runnerCallsOf(
  layer: StubShardedLayer,
  shard: string,
): readonly string[] {
  return layer.dataSource(shard).runners[0].calls;
}

function failingTransactions(
  layer: StubShardedLayer,
  factory: CommitFailingFactory,
): TypeOrmTransactionManager {
  return new TypeOrmTransactionManager(
    new ShardResolver(
      layer.router,
      new ShardDataSources(factory, layer.endpoints, layer.clock, {
        idleTtlMs: 60_000,
      }),
    ),
    layer.context,
    layer.logger,
  );
}

describe('TypeOrmTransactionManager', () => {
  let layer: StubShardedLayer;

  const write = async (
    target: ShardTarget = TARGET_A,
    transactions = layer.transactions,
  ): Promise<void> => {
    await transactions.managerFor(target, ManagerIntent.Write);
  };

  beforeEach(() => {
    layer = new StubShardedLayer();
    layer.asTenant(TENANT_A);
  });

  describe('when a transaction runs no statement', () => {
    it('opens no connection, returns the result and runs the commit hooks', async () => {
      const events: string[] = [];

      const result = await layer.transactions.runInTransaction((uow) => {
        uow.afterCommit(() => {
          events.push('committed');
        });
        return Promise.resolve('done');
      });

      expect(result).toBe('done');
      expect(events).toEqual(['committed']);
      expect(layer.factory.created).toHaveLength(0);
    });

    it('needs no tenant in the context', async () => {
      layer.context.set({});

      await expect(
        layer.transactions.runInTransaction(() => Promise.resolve('done')),
      ).resolves.toBe('done');
    });

    it('runs the rollback hooks when the body throws', async () => {
      const events: string[] = [];

      await expect(
        layer.transactions.runInTransaction(async (uow) => {
          uow.afterRollback(() => {
            events.push('rollback');
          });
          throw new Error('body failed');
        }),
      ).rejects.toThrow('body failed');

      expect(events).toEqual(['rollback']);
    });
  });

  describe('when the first statement runs', () => {
    it('binds to its shard: opens, sets the session, commits and releases, in that order', async () => {
      const result = await layer.transactions.runInTransaction(async () => {
        await write();
        return 'done';
      });

      expect(result).toBe('done');
      expect(runnerCallsOf(layer, SHARD_A)).toEqual([
        'connect',
        'begin',
        ...sessionCalls(TENANT_A),
        'commit',
        'release',
      ]);
    });

    it('sets the target tenant in the session, not the context tenant', async () => {
      await layer.transactions.runInTransaction(() => write(TARGET_B));

      expect(runnerCallsOf(layer, SHARD_B)).toEqual([
        'connect',
        'begin',
        ...sessionCalls(TENANT_B),
        'commit',
        'release',
      ]);
    });

    it('sets no tenant in the session of a user target', async () => {
      await layer.transactions.runInTransaction(() =>
        write(ShardTargets.user({ userId: 'user-1', homeTenantId: TENANT_B })),
      );

      expect(runnerCallsOf(layer, SHARD_B)).toContain(
        `query SELECT set_config($1, $2, true) ${JSON.stringify(['app.tenant_id', ''])}`,
      );
    });

    it('opens one session for statements that start at the same time', async () => {
      await layer.transactions.runInTransaction(async () => {
        await Promise.all([write(), write(), write()]);
      });

      expect(layer.dataSource(SHARD_A).runners).toHaveLength(1);
    });
  });

  describe('when the body throws after a statement', () => {
    it('rolls back, releases and rethrows the same error object', async () => {
      const error = new Error('body failed');

      await expect(
        layer.transactions.runInTransaction(async () => {
          await write();
          throw error;
        }),
      ).rejects.toBe(error);

      expect(runnerCallsOf(layer, SHARD_A)).toEqual([
        'connect',
        'begin',
        ...sessionCalls(TENANT_A),
        'rollback',
        'release',
      ]);
    });
  });

  describe('when a write meets a database that only reads', () => {
    const MOVED_TO = 'moved-instance';
    const readOnly = (): Error =>
      Object.assign(
        new Error('cannot execute INSERT in a read-only transaction'),
        { code: '25006' },
      );
    const sourcesOfShardA = (): number =>
      layer.factory.created.filter((source) => source.label === SHARD_A).length;

    it('forgets the shard instance and asks to retry, so the retry reaches the instance the shard moved to', async () => {
      const error = readOnly();

      const failure = await layer.transactions
        .runInTransaction(async () => {
          await write();
          throw error;
        })
        .catch((caught: unknown) => caught);
      layer.directory.setInstance(SHARD_A, MOVED_TO);
      await layer.transactions.runInTransaction(() => write());

      expect(failure).toMatchObject({
        code: ShardingErrorCode.TenantMigrating,
        retryable: true,
        cause: error,
        details: { logicalShard: SHARD_A },
      });
      expect(sourcesOfShardA()).toBe(2);
    });

    it('rethrows it untouched in a read-only transaction and keeps the instance', async () => {
      const error = readOnly();

      await expect(
        layer.transactions.runInTransaction(
          async () => {
            await layer.transactions.managerFor(TARGET_A, ManagerIntent.Read);
            throw error;
          },
          { readOnly: true },
        ),
      ).rejects.toBe(error);
      layer.directory.setInstance(SHARD_A, MOVED_TO);
      await layer.transactions.runInTransaction(() => write());

      expect(sourcesOfShardA()).toBe(1);
    });
  });

  describe('when the commit fails', () => {
    it('reports a QueryFailed persistence error and rolls back', async () => {
      const factory = new CommitFailingFactory();
      const transactions = failingTransactions(layer, factory);

      await expect(
        transactions.runInTransaction(async () => {
          await write(TARGET_A, transactions);
          return 'never returned';
        }),
      ).rejects.toMatchObject({
        code: PersistenceErrorCode.QueryFailed,
      });

      expect(factory.created[0].runners[0].calls).toEqual([
        'connect',
        'begin',
        ...sessionCalls(TENANT_A),
        'commit',
        'rollback',
        'release',
      ]);
    });
  });

  describe('when returning the connection fails after the commit', () => {
    it('logs it and still returns the committed result and runs the commit hooks', async () => {
      const factory = new CommitFailingFactory('release');
      const transactions = failingTransactions(layer, factory);
      const events: string[] = [];

      await expect(
        transactions.runInTransaction(async (uow) => {
          uow.afterCommit(() => {
            events.push('committed');
          });
          await write(TARGET_A, transactions);
          return 'committed result';
        }),
      ).resolves.toBe('committed result');

      expect(events).toEqual(['committed']);
      expect(factory.created[0].runners[0].calls.slice(-2)).toEqual([
        'commit',
        'release',
      ]);
      expect(layer.logger.errors.map(({ message }) => message)).toContain(
        'Transaction connection release failed',
      );
    });
  });

  describe('with commit and rollback hooks', () => {
    it('runs afterCommit hooks only after a commit', async () => {
      const events: string[] = [];

      await layer.transactions.runInTransaction(async () => {
        layer.transactions.afterCommit(() => {
          events.push('commit');
        });
        layer.transactions.afterCommit(() => {
          events.push('commit again');
        });
        await write();
        events.push('body');
      });

      expect(events).toEqual(['body', 'commit', 'commit again']);
    });

    it('runs afterRollback hooks only after a rollback', async () => {
      const events: string[] = [];

      await expect(
        layer.transactions.runInTransaction(async (uow) => {
          uow.afterCommit(() => {
            events.push('commit');
          });
          uow.afterRollback(() => {
            events.push('rollback');
          });
          await write();
          throw new Error('body failed');
        }),
      ).rejects.toThrow('body failed');

      expect(events).toEqual(['rollback']);
    });
  });

  describe('when a commit hook throws', () => {
    it('logs the failure and still returns the result', async () => {
      const result = await layer.transactions.runInTransaction((uow) => {
        uow.afterCommit(() => {
          throw new Error('hook boom');
        });
        return Promise.resolve('kept');
      });

      expect(result).toBe('kept');
      expect(layer.logger.errors).toEqual([
        {
          level: LogLevel.Error,
          message: 'Transaction afterCommit hook failed',
          fields: { error: 'hook boom' },
        },
      ]);
    });
  });

  describe('when afterCommit runs outside a transaction', () => {
    it('runs the hook immediately', () => {
      const events: string[] = [];

      layer.transactions.afterCommit(() => {
        events.push('now');
      });

      expect(events).toEqual(['now']);
    });

    it('logs a synchronous failure of the hook', () => {
      layer.transactions.afterCommit(() => {
        throw new Error('late boom');
      });

      expect(layer.logger.errors).toEqual([
        {
          level: LogLevel.Error,
          message: 'Transaction afterCommit hook failed',
          fields: { error: 'late boom' },
        },
      ]);
    });

    it('logs a rejected promise returned by the hook', async () => {
      layer.transactions.afterCommit(() =>
        Promise.reject(new Error('async boom')),
      );
      await new Promise<void>((resolve) => setImmediate(resolve));

      expect(layer.logger.errors).toEqual([
        {
          level: LogLevel.Error,
          message: 'Transaction afterCommit hook failed',
          fields: { error: 'async boom' },
        },
      ]);
    });
  });

  describe('when a transaction is nested in another one', () => {
    it('gives both bodies the same unit of work and opens one transaction', async () => {
      const seen: unknown[] = [];

      await layer.transactions.runInTransaction(async (outer) => {
        seen.push(outer);
        await write();
        await layer.transactions.runInTransaction(async (inner) => {
          seen.push(inner);
          await write();
        });
      });

      expect(seen[1]).toBe(seen[0]);
      expect(layer.dataSource(SHARD_A).runners).toHaveLength(1);
      expect(runnerCallsOf(layer, SHARD_A)).toEqual([
        'connect',
        'begin',
        ...sessionCalls(TENANT_A),
        'commit',
        'release',
      ]);
    });
  });

  describe('when a statement targets another shard', () => {
    it('rejects with CROSS_SHARD_TX and rolls back the bound shard', async () => {
      await expect(
        layer.transactions.runInTransaction(async () => {
          await write(TARGET_A);
          await write(TARGET_B);
        }),
      ).rejects.toMatchObject({
        code: ShardingErrorCode.CrossShardTransaction,
      });

      expect(runnerCallsOf(layer, SHARD_A).slice(-2)).toEqual([
        'rollback',
        'release',
      ]);
    });
  });

  describe('when two transactions run in parallel on different targets', () => {
    it('keeps each one on its own shard', async () => {
      const [databaseA, databaseB] = await Promise.all([
        layer.transactions.runInTransaction(async (uow) => {
          await write(TARGET_A);
          return uow.database;
        }),
        layer.transactions.runInTransaction(async (uow) => {
          await write(TARGET_B);
          return uow.database;
        }),
      ]);

      expect([databaseA, databaseB]).toEqual([SHARD_A, SHARD_B]);
    });
  });

  describe('when the isolation level is Serializable', () => {
    it('begins with that level', async () => {
      await layer.transactions.runInTransaction(() => write(), {
        isolation: IsolationLevel.Serializable,
      });

      expect(runnerCallsOf(layer, SHARD_A)).toContain('begin SERIALIZABLE');
    });
  });

  describe('when the transaction is read only', () => {
    it('sets the transaction read only', async () => {
      await layer.transactions.runInTransaction(() => write(), {
        readOnly: true,
      });

      expect(runnerCallsOf(layer, SHARD_A)).toContain(
        'query SET TRANSACTION READ ONLY []',
      );
    });
  });

  describe('when a statement timeout is given', () => {
    it('sets the statement_timeout for the transaction', async () => {
      await layer.transactions.runInTransaction(() => write(), {
        statementTimeoutMs: 5_000,
      });

      expect(runnerCallsOf(layer, SHARD_A)).toContain(
        `query SELECT set_config($1, $2, true) ${JSON.stringify(['statement_timeout', '5000'])}`,
      );
    });
  });

  describe('when a statement asks for the session outside a transaction', () => {
    it('rejects with TRANSACTION_REQUIRED', async () => {
      await expect(write()).rejects.toMatchObject({
        code: PersistenceErrorCode.TransactionRequired,
      });
    });
  });

  it('exposes the open unit of work only while the body runs, bound once a statement ran', async () => {
    let inside: unknown;
    const databases: string[] = [];

    await layer.transactions.runInTransaction(async (uow) => {
      inside = layer.transactions.current();
      databases.push(uow.database);
      await write();
      databases.push(uow.database);
    });

    expect(inside).toBeTruthy();
    expect(databases).toEqual(['', SHARD_A]);
    expect(layer.transactions.isInTransaction()).toBe(false);
  });
});
