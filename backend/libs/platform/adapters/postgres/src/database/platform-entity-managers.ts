import {
  ManagerIntent,
  PersistenceError,
  PersistenceErrorCode,
  ShardTargets,
  type AcrossShards,
  type EntityManagerProvider,
  type PersistenceContextProvider,
  type ShardTarget,
  type TypeOrmTransactionManager,
} from '@platform/persistence';
import { ShardingError, ShardingErrorCode } from '@platform/sharding';
import type { DataSource, EntityManager } from 'typeorm';
import type { ShardBinding } from './shard-binding.js';

/**
 * Gives the platform stores (outbox, processed messages, idempotency) the `EntityManager` of their shard. Their rows go
 * where the business change goes: they join the transaction a statement already bound. Otherwise, outside a
 * transaction a fixed shard (`ShardBinding`) wins, and then the tenant of the message or of the request context.
 */
export class PlatformEntityManagers {
  constructor(
    private readonly provider: EntityManagerProvider,
    private readonly transactions: TypeOrmTransactionManager,
    private readonly binding: ShardBinding,
    private readonly acrossShards: AcrossShards,
    private readonly context: PersistenceContextProvider,
  ) {}

  /**
   * Runs `fn` with the shard's manager. `Write` joins the open transaction or opens one on the primary;
   * `Read` goes to the replica and `ReadPrimary` to the primary, except inside a transaction, which always wins.
   * @param intent Read or write.
   * @param fn Work with the manager.
   * @param tenantId Tenant of the record, such as the one of a message, when the record names one.
   * @returns What `fn` returns.
   * @throws ShardingError `KeyMissing` without a bound transaction, a fixed shard or a tenant.
   */
  async run<T>(
    intent: ManagerIntent,
    fn: (manager: EntityManager) => Promise<T>,
    tenantId?: string,
  ): Promise<T> {
    const open = this.transactions.current();
    const session = open?.session;
    if (session !== undefined) {
      return fn(session.runner.manager);
    }
    const bound = this.binding.current();
    if (open === undefined && bound !== undefined) {
      return this.runBound(bound.dataSource, intent, fn);
    }
    return this.provider.run({ target: this.targetOf(tenantId), intent }, fn);
  }

  /**
   * Maintenance that does not belong to a tenant (retention): with a fixed shard it runs on it and, without a fixed shard,
   * goes through all the service's shards and sums what `fn` returns on each one.
   * @param fn Work on one shard; returns how many rows it touched.
   * @returns The rows touched in every shard.
   * @throws PersistenceError `PersistenceQueryFailed` if `fn` failed on any shard.
   */
  async sweep(
    fn: (manager: EntityManager) => Promise<number>,
  ): Promise<number> {
    if (this.binding.current() !== undefined) {
      return this.run(ManagerIntent.Write, fn);
    }
    const outcome = await this.acrossShards.run((connection) =>
      this.binding.run(connection, () => this.run(ManagerIntent.Write, fn)),
    );
    if (outcome.partial) {
      throw new PersistenceError(
        PersistenceErrorCode.QueryFailed,
        'The maintenance sweep failed in some shards',
        {
          details: { shards: outcome.failures.map((failure) => failure.shard) },
        },
      );
    }
    return outcome.results.reduce((sum, result) => sum + result.value, 0);
  }

  /** @throws ShardingError `KeyMissing` without the record's tenant or a tenant in the request context. */
  private targetOf(tenantId?: string): ShardTarget {
    const tenant = tenantId ?? this.context.current().tenantId;
    if (tenant === undefined) {
      throw new ShardingError(
        ShardingErrorCode.KeyMissing,
        'A platform record needs a bound transaction, a fixed shard or a tenant',
      );
    }
    return ShardTargets.tenant(tenant);
  }

  private async runBound<T>(
    dataSource: DataSource,
    intent: ManagerIntent,
    fn: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    if (intent === ManagerIntent.Write) {
      return dataSource.transaction((manager) => fn(manager));
    }
    const runner = dataSource.createQueryRunner(
      intent === ManagerIntent.Read ? 'slave' : 'master',
    );
    try {
      return await fn(runner.manager);
    } finally {
      await runner.release();
    }
  }
}
