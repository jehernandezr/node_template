import type { TransactionOptions } from '@platform/kernel';
import type { PersistenceFeature } from '../persistence-feature.js';
import type { ShardTarget } from './shard-target.js';

/**
 * Options of `TypeOrmTransactionManager.runInTransaction`: those of the port plus the target of the transaction or
 * the sharding declaration of the module that opens it. Without either, the service default declaration is used.
 */
export interface ShardedTransactionOptions extends TransactionOptions {
  readonly target?: ShardTarget;
  readonly feature?: PersistenceFeature;
  readonly source?: unknown;
}
