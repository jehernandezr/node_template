import type { ShardRegistration } from '../model/shard-registration.ts';

/**
 * Registers the logical shards of a service in its directory (`shard_instances`). It only inserts: a stored row is
 * never changed or deleted, because placing a shard on another instance belongs to a shard move.
 */
export abstract class ShardInstanceRegistry {
  /**
   * Inserts the shard with its instance unless the directory already holds it.
   * @param logicalShard Logical shard, such as `<service>_shard_0`.
   * @param instance Physical instance the deployment declares for it.
   * @returns What the directory holds for the shard afterwards.
   */
  abstract register(
    logicalShard: string,
    instance: string,
  ): Promise<ShardRegistration>;
}
