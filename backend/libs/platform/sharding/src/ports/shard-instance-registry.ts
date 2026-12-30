/** What registering a logical shard on its declared instance found in the directory. */
export enum ShardRegistrationOutcome {
  /** The shard had no row: it was inserted with the declared instance. */
  Registered = 'registered',
  /** The shard already named the declared instance: nothing changed. */
  Present = 'present',
  /** The shard already named another instance: the row was kept, since moving a shard belongs to a shard move. */
  Conflict = 'conflict',
}

/** Result of registering one logical shard on the instance its deployment declares. */
export interface ShardRegistration {
  readonly logicalShard: string;
  /** Instance the deployment declares for the shard. */
  readonly declared: string;
  /** Instance the directory holds after the registration. */
  readonly stored: string;
  readonly outcome: ShardRegistrationOutcome;
}

/**
 * Registers the logical shards of a service in its directory (`shard_instances`). `register` only inserts: a stored
 * row changes only through `relocate`, the last step of a shard move, and is never deleted.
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

  /**
   * Points the shard at another instance only if the directory still holds the expected one.
   * @param logicalShard Logical shard.
   * @param from Instance the move copied from.
   * @param to Instance the move copied to.
   * @returns Whether the directory changed.
   */
  abstract relocate(
    logicalShard: string,
    from: string,
    to: string,
  ): Promise<boolean>;
}
