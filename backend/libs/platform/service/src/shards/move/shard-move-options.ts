/** Settings of a shard move. */
export interface ShardMoveOptions {
  /** Pending WAL, in bytes, below which the copy is caught up and the source can freeze. */
  readonly caughtUpBytes: number;
  /** Longest wait for the initial copy and for the target to catch up, before the move gives up. */
  readonly copyTimeoutMs: number;
  /** Longest wait, once frozen, for the target to receive the last change. */
  readonly freezeTimeoutMs: number;
  /** How the target server reaches the source; by default, the address the process uses. */
  readonly sourceHost?: string;
  readonly sourcePort?: number;
}
