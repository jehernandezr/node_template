import { AsyncLocalStorage } from 'node:async_hooks';
import {
  TransactionManager,
  type TransactionHook,
  type TransactionOptions,
} from '@platform/kernel';
import type { LoggerPort } from '@platform/observability';
import {
  ShardAccess,
  ShardingError,
  ShardingErrorCode,
  TransactionShardGuard,
} from '@platform/sharding';
import type { EntityManager, QueryRunner } from 'typeorm';
import type { PersistenceContextProvider } from './context/persistence-context-provider.ts';
import { PersistenceError } from './errors/persistence-error.ts';
import { PersistenceErrorCode } from './errors/persistence-error-code.enum.ts';
import { PersistenceErrorTranslator } from './errors/persistence-error-translator.ts';
import { PostgresFailureClassifier } from './errors/postgres-failure-classifier.ts';
import { PostgresSqlState } from './errors/postgres-sql-state.enum.ts';
import { EntityQueries } from './entity-queries.ts';
import { SessionSetting } from './enums.ts';
import { ManagerIntent } from './model/manager-intent.enum.ts';
import type { ShardTarget } from './model/shard-target.ts';
import type { TransactionSession } from './model/transaction-session.ts';
import type { ShardResolver } from './shard-resolver.ts';
import { ShardTargets } from './shard-targets.ts';
import type { TenantWriteFence } from './tenant-write-fence.ts';
import { TypeOrmUnitOfWork } from './typeorm-unit-of-work.ts';

/**
 * Implements the kernel `TransactionManager` port with a `QueryRunner` on one shard. A transaction opens nothing until
 * its first statement, which binds it to the shard of its target: every later statement must land on the same shard,
 * checked by the `TransactionShardGuard` from `@platform/sharding` that wraps each transaction.
 */
export class TypeOrmTransactionManager extends TransactionManager<TypeOrmUnitOfWork> {
  private static readonly STATEMENT_TIMEOUT = 'statement_timeout';
  private static readonly COMMIT_HOOK_FAILED =
    'Transaction afterCommit hook failed';
  private static readonly ROLLBACK_HOOK_FAILED =
    'Transaction afterRollback hook failed';
  private static readonly FENCE_RELEASE_FAILED =
    'Tenant write fence lock release failed';
  private static readonly CONNECTION_RELEASE_FAILED =
    'Transaction connection release failed';
  private static readonly MOVED_RETRY_AFTER_SECONDS = 1;

  private readonly storage = new AsyncLocalStorage<TypeOrmUnitOfWork>();

  /**
   * @param context Actor and trace the session sets for the audit.
   * @param fence Tenant relocation barrier. Without it writes do not check it, as in databases that do not
   *   have `tenant_write_fences`.
   */
  constructor(
    private readonly resolver: ShardResolver,
    private readonly context: PersistenceContextProvider,
    private readonly logger: LoggerPort,
    private readonly fence?: TenantWriteFence,
  ) {
    super();
  }

  /**
   * Joins the open transaction: the outer one's options take precedence. A new transaction binds to a shard only when
   * its first statement runs; one that runs none commits nothing and still runs its hooks.
   */
  override async runInTransaction<T>(
    fn: (uow: TypeOrmUnitOfWork) => Promise<T>,
    options?: TransactionOptions,
  ): Promise<T> {
    const existing = this.current();
    if (existing !== null) {
      return fn(existing);
    }
    return TransactionShardGuard.run(() => this.runNew(fn, options ?? {}));
  }

  override current(): TypeOrmUnitOfWork | null {
    return this.storage.getStore() ?? null;
  }

  override isInTransaction(): boolean {
    return this.current() !== null;
  }

  /**
   * Without a transaction there is nothing to wait for: the effect runs immediately and without blocking.
   */
  override afterCommit(hook: TransactionHook): void {
    const uow = this.current();
    if (uow !== null) {
      uow.afterCommit(hook);
      return;
    }
    try {
      void Promise.resolve(hook()).catch((error: unknown) => {
        this.logHookFailure(
          TypeOrmTransactionManager.COMMIT_HOOK_FAILED,
          error,
        );
      });
    } catch (error) {
      this.logHookFailure(TypeOrmTransactionManager.COMMIT_HOOK_FAILED, error);
    }
  }

  /**
   * The manager of the open transaction for a statement on `target`. The first statement binds the transaction: it
   * resolves the shard, waits for the write gate, connects, takes the tenant's fence lock, opens `BEGIN` and sets the
   * session with the target tenant. A later write of the tenant the transaction was admitted for does not wait for
   * its gate again: it already holds the fence lock, and a move that closed the gate waits for that lock.
   * @param target Target of the statement.
   * @param intent Read or write.
   * @returns The manager of the transaction's session.
   * @throws PersistenceError `TransactionRequired` outside a transaction.
   * @throws ShardingError `CrossShardTransaction` if the transaction is bound to another shard.
   * @throws PersistenceError translated from the connection, the fence or `BEGIN` when the binding fails.
   */
  async managerFor(
    target: ShardTarget,
    intent: ManagerIntent,
  ): Promise<EntityManager> {
    const uow = this.current();
    if (uow === null) {
      throw new PersistenceError(
        PersistenceErrorCode.TransactionRequired,
        'A statement on the transaction session needs an open transaction',
      );
    }
    const session = await uow.bind(() => this.open(target, uow.options));
    await this.touch(session, target, intent);
    return session.runner.manager;
  }

  /** The original error is the one that matters to the caller, unless the shard it wrote to was moved away. */
  private async runNew<T>(
    fn: (uow: TypeOrmUnitOfWork) => Promise<T>,
    options: TransactionOptions,
  ): Promise<T> {
    const uow = new TypeOrmUnitOfWork(options);
    let result: T;
    try {
      result = await this.storage.run(uow, () => fn(uow));
    } catch (error) {
      const shard = options.readOnly === true ? undefined : uow.session?.shard;
      await this.abort(uow);
      throw shard === undefined ? error : this.movedAway(error, shard);
    }
    const session = uow.session;
    if (session !== null) {
      try {
        await session.runner.commitTransaction();
      } catch (error) {
        await this.abort(uow);
        throw PersistenceErrorTranslator.toPersistenceError(error);
      }
      await this.release(session.runner, session.admittedTenant);
    }
    await this.runHooks(
      uow.takeCommitHooks(),
      TypeOrmTransactionManager.COMMIT_HOOK_FAILED,
    );
    return result;
  }

  /**
   * In a write transaction, a statement rejected because the database only reads means a shard move froze it: the shard now lives on another
   * instance. Forgetting the cached instance lets the retry reach the new one instead of waiting for the cache to
   * expire; any other error passes through.
   */
  private movedAway(error: unknown, shard: string): unknown {
    if (
      !TypeOrmTransactionManager.causes(error).some((cause) =>
        PostgresFailureClassifier.hasSqlState(
          cause,
          PostgresSqlState.ReadOnlyTransaction,
        ),
      )
    ) {
      return error;
    }
    this.resolver.forgetInstance(shard);
    return new ShardingError(
      ShardingErrorCode.TenantMigrating,
      'The shard moved to another instance; retry the request',
      {
        details: {
          logicalShard: shard,
          retryAfterSeconds:
            TypeOrmTransactionManager.MOVED_RETRY_AFTER_SECONDS,
        },
        cause: error,
      },
    );
  }

  private static causes(error: unknown): readonly unknown[] {
    const chain: unknown[] = [];
    for (
      let current: unknown = error;
      current !== undefined && current !== null && chain.length < 5;
      current = (current as { cause?: unknown }).cause
    ) {
      chain.push(current);
    }
    return chain;
  }

  /** Rolls back the session, if a statement opened one, returns its connection and runs the rollback hooks. */
  private async abort(uow: TypeOrmUnitOfWork): Promise<void> {
    const session = uow.session;
    if (session !== null) {
      try {
        await session.runner.rollbackTransaction();
      } catch {}
      await this.release(session.runner, session.admittedTenant);
    }
    await this.runHooks(
      uow.takeRollbackHooks(),
      TypeOrmTransactionManager.ROLLBACK_HOOK_FAILED,
    );
  }

  /** Opens the session of the first statement. A failure halfway leaves nothing open behind. */
  private async open(
    target: ShardTarget,
    options: TransactionOptions,
  ): Promise<TransactionSession> {
    const readOnly = options.readOnly === true;
    const handle = await this.resolver.resolve({
      target,
      access: readOnly ? ShardAccess.Read : ShardAccess.Write,
    });
    const shard = handle.resolved.logicalShard;
    TransactionShardGuard.current()?.touch(shard);
    const runner = handle.dataSource.createQueryRunner('master');
    const fencedTenant =
      this.fence !== undefined && !readOnly
        ? handle.resolved.tenantId
        : undefined;
    let admitted = false;
    let active = false;
    try {
      await runner.connect();
      if (fencedTenant !== undefined) {
        await this.fence?.admit(runner, fencedTenant);
        admitted = true;
      }
      await runner.startTransaction(options.isolation);
      active = true;
      await this.applySession(runner, target, options);
    } catch (error) {
      if (active) {
        try {
          await runner.rollbackTransaction();
        } catch {}
      }
      await this.release(runner, admitted ? fencedTenant : undefined);
      throw PersistenceErrorTranslator.toPersistenceError(error);
    }
    return {
      shard,
      runner,
      ...(admitted && fencedTenant !== undefined
        ? { admittedTenant: fencedTenant }
        : {}),
    };
  }

  /** The shard a statement resolves to, read first so the admitted tenant skips the wait for its gate. */
  private async touch(
    session: TransactionSession,
    target: ShardTarget,
    intent: ManagerIntent,
  ): Promise<void> {
    const read = await this.resolver.resolve({
      target,
      access: ShardAccess.Read,
    });
    let shard = read.resolved.logicalShard;
    if (
      intent === ManagerIntent.Write &&
      read.resolved.tenantId !== session.admittedTenant
    ) {
      const write = await this.resolver.resolve({
        target,
        access: ShardAccess.Write,
      });
      shard = write.resolved.logicalShard;
    }
    TransactionShardGuard.current()?.touch(shard);
  }

  /**
   * Releases the barrier lock and returns the connection to the pool. If the lock is not released, closes the connection
   * before returning it, so the pool discards it and Postgres releases the lock when the session closes: if it went back to the
   * pool with the lock held, the tenant relocation would wait forever. The transaction result does not
   * change: a release that fails after a commit is logged, never thrown, because the work is already committed.
   */
  private async release(
    qr: QueryRunner,
    tenantId: string | undefined,
  ): Promise<void> {
    if (tenantId !== undefined && this.fence !== undefined) {
      try {
        await this.fence.leave(qr, tenantId);
      } catch (error) {
        this.logger.error(TypeOrmTransactionManager.FENCE_RELEASE_FAILED, {
          error: error instanceof Error ? error.message : String(error),
        });
        await this.close(qr);
      }
    }
    try {
      await qr.release();
    } catch (error) {
      this.logger.error(TypeOrmTransactionManager.CONNECTION_RELEASE_FAILED, {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  /** Closes the connection session; an already dropped connection has nothing to close. */
  private async close(qr: QueryRunner): Promise<void> {
    try {
      const connection: { end(): Promise<void> } = await qr.connect();
      await connection.end();
    } catch (error) {
      this.logger.error(TypeOrmTransactionManager.FENCE_RELEASE_FAILED, {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  /** Actor and trace come from the context; the tenant is the target's, so routing and row security agree. */
  private async applySession(
    qr: QueryRunner,
    target: ShardTarget,
    options: TransactionOptions,
  ): Promise<void> {
    const ctx = this.context.current();
    const settings: readonly (readonly [SessionSetting, string])[] = [
      [SessionSetting.ActorId, ctx.actorId ?? ''],
      [SessionSetting.ActorType, ctx.actorType ?? ''],
      [SessionSetting.TenantId, ShardTargets.sessionTenantOf(target)],
      [SessionSetting.TraceId, ctx.traceId ?? ''],
    ];
    for (const [name, value] of settings) {
      await EntityQueries.setLocal(qr, name, value);
    }
    if (options.readOnly === true) {
      await EntityQueries.readOnly(qr);
    }
    if (options.statementTimeoutMs !== undefined) {
      await EntityQueries.setLocal(
        qr,
        TypeOrmTransactionManager.STATEMENT_TIMEOUT,
        String(options.statementTimeoutMs),
      );
    }
  }

  /** Runs the effects in order. A failing effect is reported and does not change the result. */
  private async runHooks(
    hooks: readonly TransactionHook[],
    message: string,
  ): Promise<void> {
    for (const hook of hooks) {
      try {
        await hook();
      } catch (error) {
        this.logHookFailure(message, error);
      }
    }
  }

  private logHookFailure(message: string, error: unknown): void {
    this.logger.error(message, {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
