/** A logical shard to move, whole, to another physical instance. */
export interface ShardMoveRequest {
  readonly logicalShard: string;
  /** Instance that hosts the shard after the move. */
  readonly target: string;
}
