import { DurationMs, type Clock } from '@platform/kernel';
import {
  ShardDataSources,
  ShardedMigrationRunner,
  type CatalogDataSource,
  type DataSourceFactory,
  type InstanceEndpointResolver,
  type ShardLister,
  type ShardLocation,
} from '@platform/persistence';
import type { DataSource } from 'typeorm';
import { ShardMoveSides } from './shard-move-sides.ts';

/**
 * Both copies of a moving shard from the migrator's pools: the source from the process pool, the target from a pool
 * of its own, migrated before it is handed out. The target instance must already hold an empty database named after
 * the shard.
 */
export class PooledShardMoveSides extends ShardMoveSides {
  private static readonly IDLE_TTL_MS = DurationMs.Hour;

  private readonly targets: ShardDataSources;
  private readonly migrations: ShardedMigrationRunner;

  constructor(
    private readonly sources: ShardDataSources,
    factory: DataSourceFactory,
    endpoints: InstanceEndpointResolver,
    clock: Clock,
    lister: ShardLister,
    catalog: CatalogDataSource,
  ) {
    super();
    this.targets = new ShardDataSources(factory, endpoints, clock, {
      idleTtlMs: PooledShardMoveSides.IDLE_TTL_MS,
    });
    this.migrations = new ShardedMigrationRunner(lister, this.targets, catalog);
  }

  override source(location: ShardLocation): Promise<DataSource> {
    return this.sources.get(location);
  }

  override async target(location: ShardLocation): Promise<DataSource> {
    await this.migrations.migrateShard(location);
    return this.targets.get(location);
  }

  /** Closes the target pool; the process pool belongs to the context. */
  async close(): Promise<void> {
    await this.targets.close();
  }
}
