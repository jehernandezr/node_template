/**
 * The routes of a `KeyedDatabaseSet`: which logical shard holds the records of each key, kept in the set's catalog so
 * adding shards never strands a key. Implemented in `@platform/adapters-postgres` over `shard_keys`.
 */
export abstract class KeyRouteStore {
  /**
   * The shard a key was placed on.
   * @param key Key of the records.
   * @returns The logical shard, or `null` when the key has no route.
   */
  abstract find(key: string): Promise<string | null>;

  /**
   * Records the shard of a key. A key that already has a route keeps it.
   * @param key Key of the records.
   * @param logicalShard Logical shard proposed for them.
   * @returns The logical shard that holds the key: the proposed one, or the one recorded before.
   */
  abstract record(key: string, logicalShard: string): Promise<string>;

  /**
   * Drops the routes of keys whose records are gone.
   * @param keys Keys to drop.
   */
  abstract forget(keys: readonly string[]): Promise<void>;
}
