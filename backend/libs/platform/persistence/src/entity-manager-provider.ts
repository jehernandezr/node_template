import type { EntityManager } from 'typeorm';
import { ShardAccess } from '@platform/sharding';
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
   * Inside a transaction its session is always used, even if the request is ReadPrimary; the first statement binds
   * the transaction to the target's shard.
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
    if (this.transactions.isInTransaction()) {
      return fn(await this.transactions.managerFor(target, request.intent));
    }
    if (request.intent === ManagerIntent.Write) {
      return this.transactions.runInTransaction(async () =>
        fn(await this.transactions.managerFor(target, ManagerIntent.Write)),
      );
    }

    const handle = await this.resolver.resolve({
      target,
      access: ShardAccess.Read,
    });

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
