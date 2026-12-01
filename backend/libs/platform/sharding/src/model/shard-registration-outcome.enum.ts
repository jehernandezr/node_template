/** What registering a logical shard on its declared instance found in the directory. */
export enum ShardRegistrationOutcome {
  /** The shard had no row: it was inserted with the declared instance. */
  Registered = 'registered',
  /** The shard already named the declared instance: nothing changed. */
  Present = 'present',
  /** The shard already named another instance: the row was kept, since moving a shard belongs to a shard move. */
  Conflict = 'conflict',
}
