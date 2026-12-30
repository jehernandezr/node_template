import type { Clock } from '@platform/kernel';
import { PersistenceError, type ShardLocation } from '@platform/persistence';
import {
  DirectoryWriteResult,
  ShardingError,
  ShardingErrorCode,
  ShardRegistrationOutcome,
  type DirectoryStore,
  type DirectoryWriter,
  type ShardInstanceRegistry,
  type ShardRegistration,
  type TenantPlacement,
} from '@platform/sharding';
import { ArrayOverlap, Not, type EntityManager } from 'typeorm';
import type { CatalogEntityManagers } from '../database/catalog-entity-managers.ts';
import { ShardDirectoryEntity } from '../entities/shard-directory.entity.ts';
import { ShardInstanceEntity } from '../entities/shard-instance.entity.ts';
import { ShardLockEntity } from '../entities/shard-lock.entity.ts';
import { PlacementMapper } from './placement.mapper.ts';
import { PlacementValidator } from './placement.validator.ts';

/** Options of `TypeOrmDirectoryStore`. */
export interface TypeOrmDirectoryStoreOptions {
  /**
   * Whether to read from the catalog primary instead of the replica. Useful in the main region and in the move sagas,
   * which do not tolerate replica lag. Defaults to `false`.
   */
  readonly readPrimary?: boolean;
}

/**
 * TypeORM adapter of the `DirectoryStore` and `DirectoryWriter` of `@platform/sharding`, on the catalog tables
 * `shard_directory`, `shard_instances` and `shard_locks`.
 *
 * `putPlacement` is the write of the onboarding and move sagas: compare-and-set by version and shard exclusivity
 * in a single transaction. It takes with `SELECT ... FOR UPDATE` the row of each target shard in `shard_locks` (creating it
 * if missing, in order to avoid deadlocks) and the tenant row; with the locks held it rereads the directory and
 * checks version and exclusivity. `register` is the insert-only registration of the migrate entry: it never changes a
 * stored instance. `getPlacement` and `getInstance` read the replica and, on a miss, the primary: the replica may not
 * hold yet a row the primary just committed, and a miss there would report a new tenant or shard as unknown.
 * `deletePlacement` takes the same shard and tenant row locks before it deletes.
 */
export class TypeOrmDirectoryStore
  implements DirectoryStore, DirectoryWriter, ShardInstanceRegistry
{
  constructor(
    private readonly catalog: CatalogEntityManagers,
    private readonly clock: Clock,
    private readonly options: TypeOrmDirectoryStoreOptions = {},
  ) {}

  async getPlacement(tenantId: string): Promise<TenantPlacement | null> {
    const entity = await this.readCommitted((manager) =>
      manager.findOneBy(ShardDirectoryEntity, { tenantId }),
    );
    return entity === null ? null : PlacementMapper.toPlacement(entity);
  }

  async getInstance(logicalShard: string): Promise<string | null> {
    const entity = await this.readCommitted((manager) =>
      manager.findOneBy(ShardInstanceEntity, { logicalShard }),
    );
    return entity === null ? null : entity.instance;
  }

  async readPlacement(tenantId: string): Promise<TenantPlacement | null> {
    const entity = await this.catalog.readPrimary((manager) =>
      manager.findOneBy(ShardDirectoryEntity, { tenantId }),
    );
    return entity === null ? null : PlacementMapper.toPlacement(entity);
  }

  /** Always from the primary: the placement policy does not tolerate stale data. */
  async listPlacements(region: string): Promise<readonly TenantPlacement[]> {
    if (typeof region !== 'string' || region.length === 0) {
      throw PersistenceError.invalidConfiguration(
        'region',
        'a non-empty string',
      );
    }
    const entities = await this.catalog.readPrimary((manager) =>
      manager.find(ShardDirectoryEntity, {
        where: { region },
        order: { tenantId: 'ASC' },
      }),
    );
    return entities.map((entity) => PlacementMapper.toPlacement(entity));
  }

  /**
   * @throws ShardingError `InvalidConfiguration` when the new version is not `expectedVersion + 1` (or 1 for a
   * new tenant).
   */
  async putPlacement(
    placement: TenantPlacement,
    expectedVersion: number | undefined,
  ): Promise<DirectoryWriteResult> {
    PlacementValidator.assert(placement);
    if (
      expectedVersion !== undefined &&
      (!Number.isSafeInteger(expectedVersion) || expectedVersion < 0)
    ) {
      throw PersistenceError.invalidConfiguration(
        'expectedVersion',
        'a non-negative integer or undefined',
      );
    }
    if (placement.version !== (expectedVersion ?? 0) + 1) {
      throw new ShardingError(
        ShardingErrorCode.InvalidConfiguration,
        'placement.version must be expectedVersion + 1, or 1 for a new tenant',
        { details: { option: 'version' } },
      );
    }
    return this.catalog.write(async (manager) => {
      await this.lockShards(manager, placement.shardGroup);
      const stored = await manager
        .createQueryBuilder(ShardDirectoryEntity, 'd')
        .setLock('pessimistic_write')
        .where('d.tenantId = :tenantId', { tenantId: placement.tenantId })
        .getOne();
      if (stored?.version !== expectedVersion) {
        return DirectoryWriteResult.VersionConflict;
      }
      if (await this.isShardTaken(manager, placement)) {
        return DirectoryWriteResult.ShardTaken;
      }
      return this.writeGuarded(manager, placement, expectedVersion);
    });
  }

  /**
   * Takes the locks in the order `putPlacement` takes them, the shards of the stored group and then the tenant row, so
   * the delete never interleaves with a placement write of the same shards and never deadlocks with one.
   */
  async deletePlacement(
    tenantId: string,
    expectedVersion: number,
  ): Promise<DirectoryWriteResult> {
    return this.catalog.write(async (manager) => {
      const seen = await manager.findOneBy(ShardDirectoryEntity, { tenantId });
      if (seen?.version !== expectedVersion) {
        return DirectoryWriteResult.VersionConflict;
      }
      await this.lockShards(manager, seen.shardGroup);
      const stored = await manager
        .createQueryBuilder(ShardDirectoryEntity, 'd')
        .setLock('pessimistic_write')
        .where('d.tenantId = :tenantId', { tenantId })
        .getOne();
      if (stored?.version !== expectedVersion) {
        return DirectoryWriteResult.VersionConflict;
      }
      await manager.delete(ShardDirectoryEntity, {
        tenantId,
        version: expectedVersion,
      });
      return DirectoryWriteResult.Written;
    });
  }

  /**
   * Returns the registered logical shards, ordered by id.
   * @returns The shard ids.
   */
  async listShards(): Promise<string[]> {
    const entities = await this.read((manager) =>
      manager.find(ShardInstanceEntity, { order: { logicalShard: 'ASC' } }),
    );
    return entities.map((entity) => entity.logicalShard);
  }

  /**
   * Returns the logical shards with their instance, ordered by id. This is what `DirectoryShardLister` lists.
   * @returns The shard locations.
   */
  async listShardLocations(): Promise<readonly ShardLocation[]> {
    const entities = await this.read((manager) =>
      manager.find(ShardInstanceEntity, { order: { logicalShard: 'ASC' } }),
    );
    return entities.map((entity) => ({
      logicalShard: entity.logicalShard,
      instance: entity.instance,
    }));
  }

  /**
   * Registers or moves a logical shard to a physical instance.
   * @param logicalShard Logical shard.
   * @param instance Physical instance.
   */
  async setInstance(logicalShard: string, instance: string): Promise<void> {
    TypeOrmDirectoryStore.assertShardInstance(logicalShard, instance);
    await this.catalog.write((manager) =>
      manager
        .createQueryBuilder()
        .insert()
        .into(ShardInstanceEntity)
        .values({ logicalShard, instance, updatedAt: this.clock.now() })
        .orUpdate(['instance', 'updated_at'], ['logical_shard'])
        .execute(),
    );
  }

  /**
   * Inserts the shard with its instance in one transaction unless a row exists; a stored row is read back and kept.
   * @param logicalShard Logical shard.
   * @param instance Declared instance.
   * @returns The registration, with the instance the directory holds.
   */
  async register(
    logicalShard: string,
    instance: string,
  ): Promise<ShardRegistration> {
    TypeOrmDirectoryStore.assertShardInstance(logicalShard, instance);
    return this.catalog.write(async (manager) => {
      const inserted = await manager
        .createQueryBuilder()
        .insert()
        .into(ShardInstanceEntity)
        .values({ logicalShard, instance, updatedAt: this.clock.now() })
        .orIgnore()
        .returning('logical_shard')
        .execute();
      if ((inserted.raw as unknown[]).length > 0) {
        return {
          logicalShard,
          declared: instance,
          stored: instance,
          outcome: ShardRegistrationOutcome.Registered,
        };
      }
      const stored = await manager.findOneByOrFail(ShardInstanceEntity, {
        logicalShard,
      });
      return {
        logicalShard,
        declared: instance,
        stored: stored.instance,
        outcome:
          stored.instance === instance
            ? ShardRegistrationOutcome.Present
            : ShardRegistrationOutcome.Conflict,
      };
    });
  }

  /** A conditional update: it changes the row only while it still names `from`. */
  async relocate(
    logicalShard: string,
    from: string,
    to: string,
  ): Promise<boolean> {
    TypeOrmDirectoryStore.assertShardInstance(logicalShard, to);
    const result = await this.catalog.write((manager) =>
      manager.update(
        ShardInstanceEntity,
        { logicalShard, instance: from },
        { instance: to, updatedAt: this.clock.now() },
      ),
    );
    return (result.affected ?? 0) > 0;
  }

  /**
   * A row the replica lacks may be one the primary committed a moment ago, such as the placement of a tenant being
   * created, so a miss is read again from the primary before it counts as absent.
   */
  private async readCommitted<T>(
    fn: (manager: EntityManager) => Promise<T | null>,
  ): Promise<T | null> {
    const row = await this.read(fn);
    return row === null && this.options.readPrimary !== true
      ? this.catalog.readPrimary(fn)
      : row;
  }

  private read<T>(fn: (manager: EntityManager) => Promise<T>): Promise<T> {
    return this.options.readPrimary === true
      ? this.catalog.readPrimary(fn)
      : this.catalog.read(fn);
  }

  /** Takes the lock of each shard, in order and without duplicates, until the end of the transaction. */
  private async lockShards(
    manager: EntityManager,
    shards: readonly string[],
  ): Promise<void> {
    const ordered = [...new Set(shards)].sort();
    for (const logicalShard of ordered) {
      await manager
        .createQueryBuilder()
        .insert()
        .into(ShardLockEntity)
        .values({ logicalShard })
        .orIgnore()
        .execute();
    }
    await manager
      .createQueryBuilder(ShardLockEntity, 'l')
      .setLock('pessimistic_write')
      .where('l.logicalShard IN (:...shards)', { shards: ordered })
      .orderBy('l.logicalShard')
      .getMany();
  }

  /**
   * Whether another tenant occupies a shard of the group: if this placement is dedicated, any other tenant; otherwise, only a
   * dedicated tenant.
   */
  private isShardTaken(
    manager: EntityManager,
    placement: TenantPlacement,
  ): Promise<boolean> {
    return manager.exists(ShardDirectoryEntity, {
      where: {
        tenantId: Not(placement.tenantId),
        shardGroup: ArrayOverlap([...placement.shardGroup]),
        ...(placement.dedicated ? {} : { dedicated: true }),
      },
    });
  }

  /** Inserts if there is no expected version, or updates only if the stored version is still the expected one. */
  private async writeGuarded(
    manager: EntityManager,
    placement: TenantPlacement,
    expectedVersion: number | undefined,
  ): Promise<DirectoryWriteResult> {
    const values = {
      region: placement.region,
      shardGroup: [...placement.shardGroup],
      status: placement.status,
      version: placement.version,
      dedicated: placement.dedicated,
      updatedAt: this.clock.now(),
    };
    if (expectedVersion === undefined) {
      const result = await manager
        .createQueryBuilder()
        .insert()
        .into(ShardDirectoryEntity)
        .values({ tenantId: placement.tenantId, ...values })
        .orIgnore()
        .returning('tenant_id')
        .execute();
      return (result.raw as unknown[]).length > 0
        ? DirectoryWriteResult.Written
        : DirectoryWriteResult.VersionConflict;
    }
    const result = await manager
      .createQueryBuilder()
      .update(ShardDirectoryEntity)
      .set(values)
      .where({ tenantId: placement.tenantId, version: expectedVersion })
      .execute();
    return (result.affected ?? 0) > 0
      ? DirectoryWriteResult.Written
      : DirectoryWriteResult.VersionConflict;
  }

  private static assertShardInstance(
    logicalShard: string,
    instance: string,
  ): void {
    if (typeof logicalShard !== 'string' || logicalShard.length === 0) {
      throw PersistenceError.invalidConfiguration(
        'logicalShard',
        'a non-empty string',
      );
    }
    if (typeof instance !== 'string' || instance.length === 0) {
      throw PersistenceError.invalidConfiguration(
        'instance',
        'a non-empty string',
      );
    }
  }
}
