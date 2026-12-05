import type { EntityManager } from 'typeorm';
import { ShardAccess, TransactionShardGuard } from '@platform/sharding';
import type { FeatureShardTargets } from './feature-shard-targets.js';
import type { ManagerRequest } from './model/manager-request.js';
import { ManagerIntent } from './model/manager-intent.enum.js';
import type { ShardTarget } from './model/shard-target.js';
import type { ReplicaRunners } from './replica-runners.js';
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
   * @param resolver Resolves the shard of a target.
   * @param transactions The transaction of the current call, if any.
   * @param replicas Opens the runner of a replica read, or of the primary when the replica is down.
   * @param features Derives the target of a request that names a module feature instead.
   */
  constructor(
    private readonly resolver: ShardResolver,
    private readonly transactions: TypeOrmTransactionManager,
    private readonly replicas: ReplicaRunners,
    private readonly features: FeatureShardTargets,
  ) {}

  /**
   * Runs `fn` with the manager of the request's target and releases any `QueryRunner` it opened.
   * Inside a transaction its session is always used, even if the request is ReadPrimary.
   * @param request Target, or module feature, and intent.
   * @param fn Work with the manager.
   * @returns What `fn` returns.
   * @throws ShardingError `CrossShardTransaction` if there is an open transaction on another shard.
   * @throws ShardingError `KeyMissing` for a feature request without a key.
   */
  async run<T>(
    request: ManagerRequest,
    fn: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    const target = this.targetOf(request);
    if (request.intent === ManagerIntent.Write) {
      return this.transactions.runInTransaction((uow) => fn(uow.manager), {
        target,
      });
    }

    const handle = await this.resolver.resolve({
      target,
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

  private targetOf(request: ManagerRequest): ShardTarget {
    return 'target' in request
      ? request.target
      : this.features.targetOf(request.feature, request.source);
  }
}
