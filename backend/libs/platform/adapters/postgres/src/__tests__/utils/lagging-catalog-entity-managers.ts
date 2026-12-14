import {
  InMemoryMetrics,
  RecordingLogger,
} from '@platform/observability/test-utils';
import { ReplicaRunners, type CatalogDataSource } from '@platform/persistence';
import type { TenantPlacement } from '@platform/sharding';
import { FixedClock } from '@platform/kernel/test-utils';
import {
  DataSource,
  EntityManager,
  type EntityTarget,
  type FindOptionsWhere,
  type ObjectLiteral,
} from 'typeorm';
import { CatalogEntityManagers } from '../../database/catalog-entity-managers.ts';
import { ShardDirectoryEntity } from '../../entities/shard-directory.entity.ts';
import { ShardInstanceEntity } from '../../entities/shard-instance.entity.ts';

/**
 * Directory rows of one catalog node: an `EntityManager` that never connects and answers `findOneBy` by primary key
 * from memory.
 */
class CatalogNodeRows extends EntityManager {
  private readonly placements = new Map<string, ShardDirectoryEntity>();
  private readonly instances = new Map<string, ShardInstanceEntity>();

  constructor() {
    super(new DataSource({ type: 'postgres' }));
  }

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
        updatedAt: new FixedClock().now(),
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
        updatedAt: new FixedClock().now(),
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
  override async findOneBy<Entity extends ObjectLiteral>(
    target: EntityTarget<Entity>,
    where: FindOptionsWhere<Entity> | FindOptionsWhere<Entity>[],
  ): Promise<Entity | null> {
    const key = where as { tenantId?: string; logicalShard?: string };
    if (target === ShardDirectoryEntity && key.tenantId !== undefined) {
      return (this.placements.get(key.tenantId) ?? null) as Entity | null;
    }
    if (target === ShardInstanceEntity && key.logicalShard !== undefined) {
      return (this.instances.get(key.logicalShard) ?? null) as Entity | null;
    }
    return null;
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
    return fn(this.replica);
  }

  override readPrimary<T>(
    fn: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    this.reads.push('primary');
    return fn(this.primary);
  }

  override write<T>(fn: (manager: EntityManager) => Promise<T>): Promise<T> {
    return fn(this.primary);
  }
}
