/** Error codes of `@platform/service`. */
export enum ServiceErrorCode {
  InvalidDefinition = 'PLATFORM.SERVICE.INVALID_DEFINITION',
  ShutdownTimeout = 'PLATFORM.SERVICE.SHUTDOWN_TIMEOUT',
  /** The directory does not know the shard to move. */
  ShardMoveUnknownShard = 'PLATFORM.SERVICE.SHARD_MOVE_UNKNOWN_SHARD',
  /** A table has no primary key, or the directory moved the shard during the copy. */
  ShardMoveNotMovable = 'PLATFORM.SERVICE.SHARD_MOVE_NOT_MOVABLE',
  /** The target copy did not reach the source in time. */
  ShardMoveTimeout = 'PLATFORM.SERVICE.SHARD_MOVE_TIMEOUT',
  /** With the source frozen, a table holds a different number of rows on each copy. */
  ShardMoveMismatch = 'PLATFORM.SERVICE.SHARD_MOVE_MISMATCH',
}
