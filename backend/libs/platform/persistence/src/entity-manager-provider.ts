import type { EntityManager } from 'typeorm';
import { ShardAccess, TransactionShardGuard } from '@platform/sharding';
import type { ManagerRequest } from './model/manager-request.js';
import { ManagerIntent } from './model/manager-intent.enum.js';
import { ReplicaRunners } from './replica-runners.js';
import type { ShardResolver } from './shard-resolver.js';
import type { TypeOrmTransactionManager } from './typeorm-transaction-manager.js';

/**
 * Provides the correct `EntityManager`: the one of the current transaction or, outside of one, the one of the shard
 * replica (`ManagerIntent.Read`) or of the primary (`ReadPrimary`). A write opens its transaction. A read that cannot
 * connect to a replica runs on the primary and is counted, so a replica outage costs capacity, not availability
 * (ADR 0024).
 */
export class EntityManagerProvider {
  /**
   * @param resolver Resolves the shard of a request.
   * @param transactions The transaction of the current call, if any.
   * @param replicas Opens the runner of a replica read, or of the primary when the replica is down.
   */
  constructor(
    private readonly resolver: ShardResolver,
    private readonly transactions: TypeOrmTransactionManager,
    private readonly replicas: ReplicaRunners = new ReplicaRunners(),
  ) {}

  /**
   * Runs `fn` with the manager and releases any `QueryRunner` it opened.
   * Inside a transaction its session is always used, even if the request is ReadPrimary.
   * @param request Shard key and intent.
   * @param fn Work with the manager.
   * @returns What `fn` returns.
   * @throws ShardingError `CrossShardTransaction` if there is an open transaction on another shard.
   */
  async run<T>(
    request: ManagerRequest,
    fn: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    if (request.intent === ManagerIntent.Write) {
      return this.transactions.runInTransaction((uow) => fn(uow.manager), {
        feature: request.feature,
        source: request.source,
      });
    }

    const handle = await this.resolver.resolve({
      feature: request.feature,
      source: request.source,
      access: ShardAccess.Read,
    });
    const uow = this.transactions.current();
    if (uow !== undefined) {
      TransactionShardGuard.current()?.touch(handle.resolved.logicalShard);
      return fn(uow.manager);
    }

    const qr =
      request.intent === ManagerIntent.Read
        ? await this.replicas.open(
            handle.dataSource,
            handle.resolved.logicalShard,
          )
        : handle.dataSource.createQueryRunner('master');
    try {
      return await fn(qr.manager);
    } finally {
      await qr.release();
    }
  }
}
