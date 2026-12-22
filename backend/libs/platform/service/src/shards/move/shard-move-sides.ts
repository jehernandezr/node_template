import type { ShardLocation } from '@platform/persistence';
import type { DataSource } from 'typeorm';

/**
 * The connections of both copies of a moving shard. They share the logical shard and differ in the instance, so each
 * side keeps its own pool: one pool per logical shard would close the source when the target opens.
 */
export abstract class ShardMoveSides {
  /**
   * The source copy, on the instance the directory names.
   * @param location Shard on its current instance.
   * @returns The initialized connection.
   */
  abstract source(location: ShardLocation): Promise<DataSource>;

  /**
   * The target copy, with every shard migration applied.
   * @param location Shard on its new instance.
   * @returns The initialized, migrated connection.
   */
  abstract target(location: ShardLocation): Promise<DataSource>;
}
