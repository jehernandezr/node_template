/** Rows of one table on the target when the shard switched. */
export interface ShardMoveTable {
  readonly table: string;
  readonly rows: number;
}

/** What a shard move did. */
export interface ShardMoveReport {
  readonly logicalShard: string;
  readonly from: string;
  readonly to: string;
  /** False when the directory already placed the shard on the target. */
  readonly moved: boolean;
  readonly tables: readonly ShardMoveTable[];
}
