import {
  CatalogDataSource,
  EntityQueries,
  KeyRouteStore,
} from '@platform/persistence';
import { In } from 'typeorm';
import { ShardKeyEntity } from '../entities/shard-key.entity.ts';

/** `KeyRouteStore` over `shard_keys` in the catalog of the set. */
export class TypeOrmKeyRouteStore extends KeyRouteStore {
  constructor(private readonly catalog: CatalogDataSource) {
    super();
  }

  override async find(key: string): Promise<string | null> {
    const row = await this.catalog.read((manager) =>
      manager.findOneBy(ShardKeyEntity, { key }),
    );
    return row?.logicalShard ?? null;
  }

  override async record(key: string, logicalShard: string): Promise<string> {
    const inserted = await this.catalog.write((manager) =>
      EntityQueries.insertIfAbsent(manager, ShardKeyEntity, {
        key,
        logicalShard,
      }),
    );
    return inserted ? logicalShard : ((await this.find(key)) ?? logicalShard);
  }

  override async forget(keys: readonly string[]): Promise<void> {
    if (keys.length === 0) {
      return;
    }
    await this.catalog.write((manager) =>
      manager.delete(ShardKeyEntity, { key: In([...keys]) }),
    );
  }
}
