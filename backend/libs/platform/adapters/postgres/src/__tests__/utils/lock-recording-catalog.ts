import {
  InMemoryMetrics,
  RecordingLogger,
} from '@platform/observability/test-utils';
import { FixedClock } from '@platform/kernel/test-utils';
import { ReplicaRunners, type CatalogDataSource } from '@platform/persistence';
import type { TenantPlacement } from '@platform/sharding';
import {
  DataSource,
  DeleteResult,
  EntityManager,
  InsertQueryBuilder,
  InsertResult,
  SelectQueryBuilder,
  type EntityTarget,
  type ObjectLiteral,
  type QueryRunner,
} from 'typeorm';
import { CatalogEntityManagers } from '../../database/catalog-entity-managers.ts';
import { ShardDirectoryEntity } from '../../entities/shard-directory.entity.ts';
import { ShardLockEntity } from '../../entities/shard-lock.entity.ts';

/** Insert that never reaches a database: the shard lock rows the directory store makes sure exist. */
class SilentInsert<
  Entity extends ObjectLiteral,
> extends InsertQueryBuilder<Entity> {
  /** @returns An insert into the given entity, still silent. */
  override into<T extends ObjectLiteral>(): InsertQueryBuilder<T> {
    return new SilentInsert<T>(this);
  }

  /** @returns An empty result: the rows are taken as already there. */
  override async execute(): Promise<InsertResult> {
    return new InsertResult();
  }
}

/** Query builder that records the rows it locks and answers with the stored placement. */
class RecordingQueryBuilder<
  Entity extends ObjectLiteral,
> extends SelectQueryBuilder<Entity> {
  constructor(
    private readonly catalog: LockRecordingCatalog,
    private readonly target: unknown,
    dataSource: DataSource,
  ) {
    super(dataSource);
  }

  /** @returns A silent insert. */
  override insert(): InsertQueryBuilder<Entity> {
    return new SilentInsert<Entity>(this);
  }

  /** @returns No shard lock rows, recording the lock of the bound shards. */
  override async getMany(): Promise<Entity[]> {
    if (this.locks(ShardLockEntity)) {
      this.catalog.steps.push(
        `lock shards ${String(this.getParameters()['shards'])}`,
      );
    }
    return [];
  }

  /** @returns The stored placement row, recording the lock of the tenant row. */
  override async getOne(): Promise<Entity | null> {
    if (this.locks(ShardDirectoryEntity)) {
      this.catalog.steps.push('lock tenant');
    }
    return (this.catalog.row ?? null) as Entity | null;
  }

  private locks(target: unknown): boolean {
    return (
      this.target === target &&
      this.expressionMap.lockMode === 'pessimistic_write'
    );
  }
}

/** Write transaction of the recording catalog: an `EntityManager` that never connects. */
class RecordingEntityManager extends EntityManager {
  constructor(private readonly catalog: LockRecordingCatalog) {
    super(new DataSource({ type: 'postgres' }));
  }

  /** @returns The stored placement row. */
  override async findOneBy<
    Entity extends ObjectLiteral,
  >(): Promise<Entity | null> {
    return (this.catalog.row ?? null) as Entity | null;
  }

  /** @returns One deleted row, recording the delete. */
  override async delete(): Promise<DeleteResult> {
    this.catalog.steps.push('delete');
    return Object.assign(new DeleteResult(), { affected: 1, raw: [] });
  }

  override createQueryBuilder<Entity extends ObjectLiteral>(
    entityClass: EntityTarget<Entity>,
    alias: string,
    queryRunner?: QueryRunner,
  ): SelectQueryBuilder<Entity>;
  override createQueryBuilder(
    queryRunner?: QueryRunner,
  ): SelectQueryBuilder<ObjectLiteral>;
  /**
   * @param target Entity class the builder selects, if any.
   * @returns A builder that records the rows it locks.
   */
  override createQueryBuilder<Entity extends ObjectLiteral>(
    target?: EntityTarget<Entity> | QueryRunner,
  ): SelectQueryBuilder<Entity> {
    return new RecordingQueryBuilder<Entity>(
      this.catalog,
      target,
      this.connection,
    );
  }
}

/**
 * Catalog whose write transaction records, in order, the locks the directory store takes and the rows it deletes.
 */
export class LockRecordingCatalog extends CatalogEntityManagers {
  readonly steps: string[] = [];
  row?: ShardDirectoryEntity;

  constructor() {
    super(
      {} as CatalogDataSource,
      new ReplicaRunners(new InMemoryMetrics(), new RecordingLogger()),
    );
  }

  /**
   * Stores the placement row the transaction reads.
   * @param placement Placement to store.
   */
  store(placement: TenantPlacement): void {
    this.row = Object.assign(new ShardDirectoryEntity(), {
      ...placement,
      shardGroup: [...placement.shardGroup],
      updatedAt: new FixedClock().now(),
    });
  }

  override write<T>(fn: (manager: EntityManager) => Promise<T>): Promise<T> {
    return fn(new RecordingEntityManager(this));
  }
}
