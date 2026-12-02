/** Shard that did not respond in time or failed during a walk. */
export interface ShardFailure {
  readonly shard: string;
  readonly timedOut: boolean;
  /** Stable error code: the one of a `PlatformError`, or `PLATFORM.PERSISTENCE.QUERY_FAILED` for any other error. */
  readonly code?: string;
}
