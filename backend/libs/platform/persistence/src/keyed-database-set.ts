import { ConsistentHashRing, LruMap } from '@platform/sharding';
import type { DataSource, EntityManager } from 'typeorm';
import type { CatalogDataSource } from './catalog-data-source.ts';
import { AcrossShards } from './across-shards.ts';
import { PersistenceErrorCode } from './errors/persistence-error-code.enum.ts';
import { PersistenceError } from './errors/persistence-error.ts';
import type { AcrossShardsOptions } from './model/across-shards-options.ts';
import type { AcrossShardsResult } from './model/across-shards-result.ts';
import type { ShardLocation } from './model/shard-location.ts';
import type { Clock } from '@platform/kernel';
import type { LoggerPort } from '@platform/observability';
import type { KeyRouteStore } from './ports/key-route-store.ts';
import type { ShardLister } from './ports/shard-lister.ts';
import type { ShardDataSources } from './shard-data-sources.ts';

/** Collaborators of `KeyedDatabaseSet`. */
export interface KeyedDatabaseSetDeps {
  /** Connections to the shards of the set. */
  readonly shards: ShardDataSources;
  /** Connection to the catalog of the set. */
  readonly catalog: CatalogDataSource;
  /** Lists the shards of the set with their instance. */
  readonly lister: ShardLister;
  /** The shard of each key, in the catalog of the set. */
  readonly routes: KeyRouteStore;
  readonly clock: Clock;
  readonly logger: LoggerPort;
}

/**
 * A database set whose records are routed by a key that is not a tenant, such as the saga log by saga id. The caller
 * names the key and never a shard: `place` puts a new key on a shard through a consistent hash ring over the listed
 * shards and records its route in the catalog, and `read` and `write` reach that shard again, from a bounded
 * in-process map, the route or, for a key whose route was never recorded, the same placement. The route keeps a key
 * where it was placed when shards are added. The shard list is read again at most once per `REFRESH_MS`, so a new
 * shard takes new keys without a restart. Reads go to the primary: a keyed record is read where it was just written.
 * `everyShard` walks the set with `AcrossShards`.
 */
export class KeyedDatabaseSet {
  /** How long the shard list is kept before it is read again. */
  static readonly REFRESH_MS = 60_000;
  /** Routes kept in process at most. */
  static readonly MAX_REMEMBERED = 10_000;

  private ring: ConsistentHashRing | null = null;
  private locations = new Map<string, ShardLocation>();
  private readAt = 0;
  private readonly remembered = new LruMap<string, string>(
    KeyedDatabaseSet.MAX_REMEMBERED,
  );
  private readonly across: AcrossShards;

  constructor(private readonly deps: KeyedDatabaseSetDeps) {
    this.across = new AcrossShards(
      deps.lister,
      deps.shards,
      null,
      deps.clock,
      deps.logger,
    );
  }

  /**
   * Writes the first records of a new key: records its route first, so no record is ever written where the route
   * does not lead, and then runs `fn` in one transaction on that shard. A key that already has a route keeps it.
   * @param key Key of the records.
   * @param fn Work on the shard.
   * @returns What `fn` returns.
   * @throws PersistenceError `PersistenceShardsUnavailable` when the set has no shard.
   */
  async place<T>(
    key: string,
    fn: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    const logicalShard = await this.deps.routes.record(
      key,
      await this.placementOf(key),
    );
    this.remembered.set(key, logicalShard);
    return (await this.shard(logicalShard)).transaction(fn);
  }

  /**
   * Reads the records of a key from the primary of its shard.
   * @param key Key of the records.
   * @param fn Work on the shard.
   * @returns What `fn` returns.
   * @throws PersistenceError `PersistenceShardsUnavailable` when the set does not list the key's shard.
   */
  async read<T>(
    key: string,
    fn: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    const runner = (await this.shardOf(key)).createQueryRunner('master');
    try {
      return await fn(runner.manager);
    } finally {
      await runner.release();
    }
  }

  /**
   * Writes the records of a key in one transaction on its shard.
   * @param key Key of the records.
   * @param fn Work on the shard.
   * @returns What `fn` returns.
   * @throws PersistenceError `PersistenceShardsUnavailable` when the set does not list the key's shard.
   */
  async write<T>(
    key: string,
    fn: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    return (await this.shardOf(key)).transaction(fn);
  }

  /**
   * Runs `fn` in a transaction on every shard of the set. A down shard is reported in `failures`, never thrown.
   * @param fn Work on one shard.
   * @param options Deadline and concurrency of the walk.
   * @returns The result of each shard and the failed shards.
   */
  everyShard<T>(
    fn: (manager: EntityManager) => Promise<T>,
    options?: AcrossShardsOptions,
  ): Promise<AcrossShardsResult<T>> {
    return this.across.run(
      (connection) => connection.dataSource.transaction(fn),
      options,
    );
  }

  /**
   * Drops the routes of keys whose records were deleted.
   * @param keys Keys to drop.
   */
  async forget(keys: readonly string[]): Promise<void> {
    await this.deps.routes.forget(keys);
    for (const key of keys) {
      this.remembered.delete(key);
    }
  }

  /**
   * The catalog of the set, for the indexes it holds beside the routes.
   * @returns The catalog, read and written with `read` and `write`.
   */
  get catalog(): CatalogDataSource {
    return this.deps.catalog;
  }

  /** Closes the connections of the set. */
  async close(): Promise<void> {
    await this.deps.shards.close();
    await this.deps.catalog.close();
  }

  private async shardOf(key: string): Promise<DataSource> {
    const remembered = this.remembered.get(key);
    if (remembered !== null) {
      return this.shard(remembered);
    }
    const routed = await this.deps.routes.find(key);
    if (routed === null) {
      return this.shard(await this.placementOf(key));
    }
    this.remembered.set(key, routed);
    return this.shard(routed);
  }

  private async placementOf(key: string): Promise<string> {
    const stale =
      this.deps.clock.now().getTime() - this.readAt >=
      KeyedDatabaseSet.REFRESH_MS;
    if (this.ring === null || stale) {
      await this.refresh();
    }
    const logicalShard = (this.ring as ConsistentHashRing).locate(key);
    if (logicalShard === null) {
      throw new PersistenceError(
        PersistenceErrorCode.ShardsUnavailable,
        'The database set has no shard to place a key on',
      );
    }
    return logicalShard;
  }

  private async shard(logicalShard: string): Promise<DataSource> {
    let location = this.locations.get(logicalShard);
    if (location === undefined) {
      await this.refresh();
      location = this.locations.get(logicalShard);
    }
    if (location === undefined) {
      throw new PersistenceError(
        PersistenceErrorCode.ShardsUnavailable,
        `The database set has no shard ${logicalShard}`,
      );
    }
    return this.deps.shards.get(location);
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
