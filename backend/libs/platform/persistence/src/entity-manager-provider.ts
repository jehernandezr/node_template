import type { EntityManager } from 'typeorm';
import { ShardAccess } from '@platform/sharding';
import { ManagerIntent } from './model/manager-intent.enum.ts';
import type { ReplicaRunners } from './replica-runners.ts';
import type { ShardResolver } from './shard-resolver.ts';
import type { TypeOrmTransactionManager } from './typeorm-transaction-manager.ts';
import type { ShardTarget } from './model/shard-target.ts';

/** What a repository requests from `EntityManagerProvider.run`: the target and the intent. */
export interface ManagerRequest {
  readonly target: ShardTarget;
  readonly intent: ManagerIntent;
}

/**
 * Provides the correct `EntityManager`: the one of the current transaction or, outside of one, the one of the shard
 * replica (`ManagerIntent.Read`) or of the primary (`ReadPrimary`). A write opens its transaction. A read that cannot
 * connect to a replica runs on the primary and is counted, so a replica outage costs capacity, not availability
 *.
 */
export class EntityManagerProvider {
  /**
   * @param resolver Resolves the shard of a target.
   * @param transactions The transaction of the current call, if any.
   * @param replicas Opens the runner of a replica read, or of the primary when the replica is down.
   */
  constructor(
    private readonly resolver: ShardResolver,
    private readonly transactions: TypeOrmTransactionManager,
    private readonly replicas: ReplicaRunners,
  ) {}

  /**
   * Runs `fn` with the manager of the request's target and releases any `QueryRunner` it opened.
   * Inside a transaction its session is always used, even if the request is ReadPrimary; the first statement binds
   * the transaction to the target's shard.
   * @param request Target and intent.
   * @param fn Work with the manager.
   * @returns What `fn` returns.
   * @throws ShardingError `CrossShardTransaction` if there is an open transaction on another shard.
   */
  async run<T>(
    request: ManagerRequest,
    fn: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    const { target } = request;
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
}
