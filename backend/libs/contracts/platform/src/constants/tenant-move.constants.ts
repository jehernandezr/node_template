/** Limits and timeouts of the RPCs that move a tenant between shards and regions. */
export const TenantMoveLimits = {
  /** Maximum length of the identifier of a shard group or a region. */
  targetMaxLength: 64,
  /** Maximum length of a PostgreSQL table name. */
  tableNameMaxLength: 63,
  /** Tables a service declares in its move manifest. */
  maxTables: 64,
  /** Maximum length of a table checksum (hexadecimal). */
  checksumMaxLength: 64,
  /** Timeout of a copy call: copies a bounded batch and returns the progress; the saga repeats until the round finishes. */
  syncTimeoutMs: 6_000,
  /** Timeout of an RPC of the final round and the verification, in batches like the copy. */
  finalizeTimeoutMs: 6_000,
  /** Timeout of a cancellation call, in batches. */
  abortTimeoutMs: 6_000,
  /** Timeout of pointing a service's directory to the destination, or back to the source. */
  pointTimeoutMs: 6_000,
  /** Timeout of reopening the writes of a service on the destination. */
  reopenTimeoutMs: 6_000,
  /** Timeout of a source cleanup call, in batches. */
  cleanupTimeoutMs: 6_000,
  /** Timeout of a tenant erasure call, in batches. */
  eraseTimeoutMs: 6_000,
} as const;
