import { InMemoryMetrics } from '@platform/observability/test-utils';
import { ReplicaRunners, type CatalogDataSource } from '@platform/persistence';
import { RecordingLogger } from '@platform/persistence/test-utils';
import type { TenantPlacement } from '@platform/sharding';
import type { EntityManager } from 'typeorm';
import { CatalogEntityManagers } from '../../database/catalog-entity-managers.js';
import { ShardDirectoryEntity } from '../../entities/shard-directory.entity.js';
import { ShardInstanceEntity } from '../../entities/shard-instance.entity.js';

/** Directory rows of one catalog node, answering `findOneBy` by primary key. */
class CatalogNodeRows {
  private readonly placements = new Map<string, ShardDirectoryEntity>();
  private readonly instances = new Map<string, ShardInstanceEntity>();

  /**
   * Stores a placement row.
   * @param placement Placement to store.
   */
  putPlacement(placement: TenantPlacement): void {
    this.placements.set(
      placement.tenantId,
      Object.assign(new ShardDirectoryEntity(), {
        ...placement,
        shardGroup: [...placement.shardGroup],
        updatedAt: new Date(0),
      }),
    );
  }

  /**
   * Stores a shard instance row.
   * @param logicalShard Logical shard.
   * @param instance Physical instance.
   */
  putInstance(logicalShard: string, instance: string): void {
    this.instances.set(
      logicalShard,
      Object.assign(new ShardInstanceEntity(), {
        logicalShard,
        instance,
        updatedAt: new Date(0),
      }),
    );
  }

  /**
   * Copies every row of another node, as streaming replication does once it catches up.
   * @param source Node to copy.
   */
  copyFrom(source: CatalogNodeRows): void {
    source.placements.forEach((row, key) => this.placements.set(key, row));
    source.instances.forEach((row, key) => this.instances.set(key, row));
  }

  /**
   * The row of a directory entity by its primary key, or `null`.
   * @param target Entity class.
   * @param where Primary key.
   * @returns The row, or `null`.
   */
  async findOneBy(
    target: unknown,
    where: { tenantId?: string; logicalShard?: string },
  ): Promise<ShardDirectoryEntity | ShardInstanceEntity | null> {
    if (target === ShardDirectoryEntity && where.tenantId !== undefined) {
      return this.placements.get(where.tenantId) ?? null;
    }
    if (target === ShardInstanceEntity && where.logicalShard !== undefined) {
      return this.instances.get(where.logicalShard) ?? null;
    }
    return null;
  }

  /** This node as the `EntityManager` the directory store reads with. */
  manager(): EntityManager {
    return this as unknown as EntityManager;
  }
}

/**
 * Catalog with a primary and an asynchronous replica: rows committed on the primary reach the replica only on
 * `replicate`, so a test can read right after a commit, before the replica applied it.
 */
export class LaggingCatalogEntityManagers extends CatalogEntityManagers {
  readonly reads: string[] = [];
  private readonly primary = new CatalogNodeRows();
  private readonly replica = new CatalogNodeRows();

  constructor() {
    super(
      {} as CatalogDataSource,
      new ReplicaRunners(new InMemoryMetrics(), new RecordingLogger()),
    );
  }

  /**
   * Commits a placement on the primary only.
   * @param placement Placement just written.
   */
  commitPlacement(placement: TenantPlacement): void {
    this.primary.putPlacement(placement);
  }

  /**
   * Commits a shard instance on the primary only.
   * @param logicalShard Logical shard.
   * @param instance Physical instance.
   */
  commitInstance(logicalShard: string, instance: string): void {
    this.primary.putInstance(logicalShard, instance);
  }

  /** Lets the replica catch up with every commit of the primary. */
  replicate(): void {
    this.replica.copyFrom(this.primary);
  }

  override read<T>(fn: (manager: EntityManager) => Promise<T>): Promise<T> {
    this.reads.push('replica');
    return fn(this.replica.manager());
  }

  override readPrimary<T>(
    fn: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    this.reads.push('primary');
    return fn(this.primary.manager());
  }

  override write<T>(fn: (manager: EntityManager) => Promise<T>): Promise<T> {
    return fn(this.primary.manager());
  }
}
