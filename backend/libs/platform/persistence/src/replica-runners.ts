import type { DataSource, QueryRunner } from 'typeorm';
import type { LoggerPort, MetricsPort } from '@platform/observability';

/** Metrics the persistence layer publishes. */
export enum PersistenceMetric {
  /** Counter of reads that could not connect to a replica and ran on the primary, per logical shard or catalog. */
  ReplicaFallbacks = 'platform.persistence.replica.fallbacks',
}

/** Attributes of the persistence metrics. */
export enum PersistenceMetricAttribute {
  Database = 'database',
}

/**
 * Opens the runner of a read outside a transaction on a replica, or on the primary when the replica refuses the
 * connection. Each fallback is counted and logged, so a replica outage costs capacity, not availability.
 * A replica pool that is saturated is not an outage: its checkout timeout is thrown, so the load of a busy replica never
 * moves onto the primary.
 */
export class ReplicaRunners {
  private static readonly FALLBACK =
    'Replica connection failed; the read runs on the primary';
  private static readonly POOL_CHECKOUT_TIMEOUT =
    'timeout exceeded when trying to connect';

  /**
   * @param metrics Counts the reads that fell back to the primary.
   * @param logger Logs each fallback.
   */
  constructor(
    private readonly metrics: MetricsPort,
    private readonly logger: LoggerPort,
  ) {}

  /**
   * A connected replica runner, or a primary runner when the replica cannot be reached.
   * @param dataSource The `DataSource` of the database, with its replicas.
   * @param database What the counter and the log name: a logical shard or a catalog.
   * @returns The runner; the caller releases it.
   * @throws Error The checkout timeout of a saturated replica pool.
   */
  async open(dataSource: DataSource, database: string): Promise<QueryRunner> {
    const replica = dataSource.createQueryRunner('slave');
    try {
      await replica.connect();
      return replica;
    } catch (error) {
      await replica.release().catch(() => undefined);
      if (
        error instanceof Error &&
        error.message === ReplicaRunners.POOL_CHECKOUT_TIMEOUT
      ) {
        throw error;
      }
      this.metrics.increment(PersistenceMetric.ReplicaFallbacks, {
        [PersistenceMetricAttribute.Database]: database,
      });
      this.logger.warn(ReplicaRunners.FALLBACK, {
        database,
        error: error instanceof Error ? error.message : String(error),
      });
      return dataSource.createQueryRunner('master');
    }
  }
}
