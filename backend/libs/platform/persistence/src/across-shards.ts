import { DeadlineExceededError, Deadline } from '@platform/primitives';
import type { Clock, TransactionManager } from '@platform/kernel';
import type { LoggerPort } from '@platform/observability';
import { ShardingError, ShardingErrorCode } from '@platform/sharding';
import { PersistenceError } from './errors/persistence-error.ts';
import { PersistenceErrorTranslator } from './errors/persistence-error-translator.ts';
import type { AcrossShardsOptions } from './model/across-shards-options.ts';
import type { AcrossShardsResult } from './model/across-shards-result.ts';
import type { ShardFailure } from './model/shard-failure.ts';
import type { ShardLocation } from './model/shard-location.ts';
import type { ShardLister } from './ports/shard-lister.ts';
import type { ShardDataSources } from './shard-data-sources.ts';
import type { DataSource } from 'typeorm';

/** A shard and its initialized `DataSource`, without a tenant: what each `AcrossShards` step receives. */
export interface ShardConnection {
  readonly location: ShardLocation;
  readonly dataSource: DataSource;
}

/**
 * Walks several shards for reports and maintenance tasks, with a deadline and bounded concurrency. A shard that fails
 * is reported with the code of its classified error and its cause is logged. Without a transaction manager (a set the
 * service opens no ambient transaction on, such as a `KeyedDatabaseSet`), it does not check for an open transaction.
 */
export class AcrossShards {
  static readonly DEFAULT_CONCURRENCY = 4;
  static readonly DEFAULT_SHARD_TIMEOUT_MS = 5_000;
  private static readonly SHARD_FAILED = 'Shard walk failed on one shard';

  /**
   * The rows every shard answered, in shard order.
   * @param outcome Result of a pass whose work returns rows.
   * @returns The rows of the shards that answered.
   */
  static rows<T>(outcome: AcrossShardsResult<readonly T[]>): T[] {
    return outcome.results.flatMap((result) => result.value);
  }

  /**
   * The sum of the counts every shard answered, such as the rows each one deleted.
   * @param outcome Result of a pass whose work returns a count.
   * @returns The total of the shards that answered.
   */
  static total(outcome: AcrossShardsResult<number>): number {
    return outcome.results.reduce((total, result) => total + result.value, 0);
  }

  constructor(
    private readonly lister: ShardLister,
    private readonly sources: ShardDataSources,
    private readonly transactions: TransactionManager | null,
    private readonly clock: Clock,
    private readonly logger: LoggerPort,
  ) {}

  /**
   * Runs `fn` on each shard. Never throws because of a down shard: reports it in `failures` and marks `partial`.
   * The deadline of each shard covers opening its data source as well as `fn`.
   * @param fn Work on one shard.
   * @param options Deadline and concurrency.
   * @returns The results and the failed shards.
   * @throws PersistenceError `PersistenceInvalidConfig` for an invalid option.
   * @throws ShardingError `CrossShardTransaction` if called inside a transaction.
   */
  async run<T>(
    fn: (connection: ShardConnection) => Promise<T>,
    options?: AcrossShardsOptions,
  ): Promise<AcrossShardsResult<T>> {
    const concurrency =
      options?.concurrency ?? AcrossShards.DEFAULT_CONCURRENCY;
    const timeoutMs =
      options?.shardTimeoutMs ?? AcrossShards.DEFAULT_SHARD_TIMEOUT_MS;
    if (!Number.isInteger(concurrency) || concurrency < 1) {
      throw PersistenceError.invalidConfiguration(
        'concurrency',
        'an integer >= 1',
      );
    }
    if (!Number.isInteger(timeoutMs) || timeoutMs < 1) {
      throw PersistenceError.invalidConfiguration(
        'shardTimeoutMs',
        'an integer >= 1',
      );
    }
    if (this.transactions?.isInTransaction() === true) {
      throw new ShardingError(
        ShardingErrorCode.CrossShardTransaction,
        'A cross-shard query cannot run inside a transaction',
      );
    }

    const locations = await this.lister.list();
    const values = Array.from(
      { length: locations.length },
      (): { readonly value: T } | null => null,
    );
    const failed = Array.from(
      { length: locations.length },
      (): ShardFailure | null => null,
    );
    let next = 0;

    const worker = async (): Promise<void> => {
      while (next < locations.length) {
        const i = next;
        next += 1;
        const location = locations[i];
        try {
          values[i] = await this.runOne(location, timeoutMs, fn);
        } catch (error) {
          failed[i] = this.failure(location, error);
        }
      }
    };
    await Promise.all(
      Array.from({ length: Math.min(concurrency, locations.length) }, () =>
        worker(),
      ),
    );

    const results = locations.flatMap((location, i) => {
      const entry = values[i];
      return entry === null
        ? []
        : [{ shard: location.logicalShard, value: entry.value }];
    });
    const failures = failed.filter(
      (failure): failure is ShardFailure => failure !== null,
    );
    return { results, failures, partial: failures.length > 0 };
  }

  private failure(location: ShardLocation, error: unknown): ShardFailure {
    const failure = {
      shard: location.logicalShard,
      timedOut: error instanceof DeadlineExceededError,
      code: PersistenceErrorTranslator.toPersistenceError(error).code,
    };
    this.logger.warn(AcrossShards.SHARD_FAILED, {
      ...failure,
      error: error instanceof Error ? error.message : String(error),
    });
    return failure;
  }

  private async runOne<T>(
    location: ShardLocation,
    timeoutMs: number,
    fn: (connection: ShardConnection) => Promise<T>,
  ): Promise<{ readonly value: T }> {
    const value = await Deadline.after(timeoutMs, this.clock).race(async () => {
      const dataSource = await this.sources.get(location);
      return fn({ location, dataSource });
    });
    return { value };
  }
}
