/** Metrics the persistence layer publishes. */
export enum PersistenceMetric {
  /** Counter of reads that could not connect to a replica and ran on the primary, per logical shard or catalog. */
  ReplicaFallbacks = 'platform.persistence.replica.fallbacks',
}

/** Attributes of the persistence metrics. */
export enum PersistenceMetricAttribute {
  Database = 'database',
}
