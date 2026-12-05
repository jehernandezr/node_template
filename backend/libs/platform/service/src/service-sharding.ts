import type { ShardKey } from '@platform/sharding';

/** How the service routes its data by default. */
export interface ServiceSharding {
  /** Routing key of the service's data. Transactions do not read it: each binds to the shard of its first statement. */
  readonly defaultKey: ShardKey;
}
