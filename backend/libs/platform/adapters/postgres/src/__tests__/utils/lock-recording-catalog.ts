import { InMemoryMetrics } from '@platform/observability/test-utils';
import { ReplicaRunners, type CatalogDataSource } from '@platform/persistence';
import { RecordingLogger } from '@platform/persistence/test-utils';
import type { TenantPlacement } from '@platform/sharding';
import type { EntityManager } from 'typeorm';
import { CatalogEntityManagers } from '../../database/catalog-entity-managers.js';
import { ShardDirectoryEntity } from '../../entities/shard-directory.entity.js';
import { ShardLockEntity } from '../../entities/shard-lock.entity.js';

/** Query builder that records the locked entity and the parameters of the statement it ends with. */
class RecordingQueryBuilder {
  private locked = false;
  private parameters: Record<string, unknown> = {};

  constructor(
    private readonly catalog: LockRecordingCatalog,
    private readonly target: unknown,
  ) {}

  /** @returns This builder, marked as locking. */
  setLock(): this {
    this.locked = true;
    return this;
  }

  /**
   * @param _condition Ignored condition text.
   * @param parameters Bound parameters.
   * @returns This builder.
   */
  where(_condition: string, parameters: Record<string, unknown>): this {
    this.parameters = parameters;
    return this;
  }

  /** @returns This builder. */
  orderBy(): this {
    return this;
  }

  /** @returns This builder. */
  insert(): this {
    return this;
  }

  /** @returns This builder. */
  into(): this {
    return this;
  }

  /** @returns This builder. */
  values(): this {
    return this;
  }

  /** @returns This builder. */
  orIgnore(): this {
    return this;
  }

  /** @returns Nothing: the shard lock row insert. */
  async execute(): Promise<void> {
    return undefined;
  }

  /** @returns The shard lock rows, recorded as a shard lock. */
  async getMany(): Promise<unknown[]> {
    if (this.locked && this.target === ShardLockEntity) {
      this.catalog.steps.push(
        `lock shards ${String(this.parameters['shards'])}`,
      );
    }
    return [];
  }

  /** @returns The stored placement row, recorded as a tenant row lock. */
  async getOne(): Promise<ShardDirectoryEntity | null> {
    if (this.locked && this.target === ShardDirectoryEntity) {
      this.catalog.steps.push('lock tenant');
    }
    return this.catalog.row ?? null;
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
      updatedAt: new Date(0),
    });
  }

  override write<T>(fn: (manager: EntityManager) => Promise<T>): Promise<T> {
    const manager = {
      findOneBy: async () => this.row ?? null,
      createQueryBuilder: (target?: unknown) =>
        new RecordingQueryBuilder(this, target),
      delete: async () => {
        this.steps.push('delete');
        return { affected: 1, raw: [] };
      },
    };
    return fn(manager as unknown as EntityManager);
  }
}
