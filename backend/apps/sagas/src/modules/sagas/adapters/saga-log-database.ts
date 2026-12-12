import type { Clock } from '@platform/kernel';
import {
  PersistenceError,
  PersistenceErrorCode,
  type CatalogDataSource,
  type ShardDataSources,
  type ShardLister,
  type ShardLocation,
} from '@platform/persistence';
import { ConsistentHashRing } from '@platform/sharding';
import type { DataSource } from 'typeorm';

/** Collaborators of `SagaLogDatabase`. */
export interface SagaLogDatabaseDeps {
  /** Connections to the shards of the saga log. */
  readonly shards: ShardDataSources;
  /** Connection to the catalog of the saga log, which holds the saga directory and the shard list. */
  readonly catalog: CatalogDataSource;
  /** Lists the shards of the saga log with their instance. */
  readonly lister: ShardLister;
  readonly clock: Clock;
}

/**
 * The database set of the saga log: its catalog and its shards, apart from the database of the service that runs the
 * saga. A new saga is placed on a shard by its id through a consistent hash ring over the listed shards. The shard
 * list is read again at most once per `REFRESH_MS`, so a shard added to the set starts taking new sagas without a
 * restart, and the saga directory keeps where each saga went.
 */
export class SagaLogDatabase {
  /** How long the shard list is kept before it is read again. */
  static readonly REFRESH_MS = 60_000;

  private ring: ConsistentHashRing | null = null;
  private locations = new Map<string, ShardLocation>();
  private readAt = 0;

  constructor(private readonly deps: SagaLogDatabaseDeps) {}

  /**
   * The shard a new saga goes to.
   * @param sagaId Saga id.
   * @returns The shard and its instance.
   * @throws PersistenceError `PersistenceShardsUnavailable` when the set has no shard.
   */
  async place(sagaId: string): Promise<ShardLocation> {
    const ring = await this.currentRing();
    const shard = ring.locate(sagaId);
    const location = shard === null ? undefined : this.locations.get(shard);
    if (location === undefined) {
      throw new PersistenceError(
        PersistenceErrorCode.ShardsUnavailable,
        'The saga log has no shard to place a saga on',
      );
    }
    return location;
  }

  /**
   * Every shard of the set.
   * @returns The shards with their instance.
   */
  async shards(): Promise<readonly ShardLocation[]> {
    await this.currentRing();
    return [...this.locations.values()];
  }

  /**
   * The connection to a shard of the set.
   * @param logicalShard Logical shard.
   * @returns The initialized data source.
   * @throws PersistenceError `PersistenceShardsUnavailable` when the set does not list the shard.
   */
  async shard(logicalShard: string): Promise<DataSource> {
    let location = this.locations.get(logicalShard);
    if (location === undefined) {
      await this.refresh();
      location = this.locations.get(logicalShard);
    }
    if (location === undefined) {
      throw new PersistenceError(
        PersistenceErrorCode.ShardsUnavailable,
        `The saga log has no shard ${logicalShard}`,
      );
    }
    return this.deps.shards.get(location);
  }

  /**
   * The connection to the catalog of the set.
   * @returns The initialized data source.
   */
  catalog(): Promise<DataSource> {
    return this.deps.catalog.get();
  }

  /** Closes the connections of the set. */
  async close(): Promise<void> {
    await this.deps.shards.close();
    await this.deps.catalog.close();
  }

  private async currentRing(): Promise<ConsistentHashRing> {
    const stale =
      this.deps.clock.now().getTime() - this.readAt >=
      SagaLogDatabase.REFRESH_MS;
    if (this.ring === null || stale) {
      await this.refresh();
    }
    return this.ring as ConsistentHashRing;
  }

  private async refresh(): Promise<void> {
    const listed = await this.deps.lister.list();
    const ring = new ConsistentHashRing();
    const locations = new Map<string, ShardLocation>();
    for (const location of listed) {
      ring.add(location.logicalShard);
      locations.set(location.logicalShard, location);
    }
    this.ring = ring;
    this.locations = locations;
    this.readAt = this.deps.clock.now().getTime();
  }
}
