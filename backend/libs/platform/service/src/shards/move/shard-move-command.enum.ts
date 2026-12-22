/** The `migrate` subcommands that move a logical shard to another instance. */
export enum ShardMoveCommand {
  /** Copies the shard, freezes the source and switches the directory. */
  Move = 'move-shard',
  /** Stops a move that did not switch and opens the source again. */
  Abort = 'abort-shard-move',
}
