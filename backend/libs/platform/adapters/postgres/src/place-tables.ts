import type { EntityClass, MigrationClass } from '@platform/persistence';
import { PlaceEntity } from './entities/place.entity.ts';
import { CreatePlaces1794800001501 } from './migrations/places/1794800001501-CreatePlaces.ts';

/**
 * The shard tables of `TypeOrmPlaceStore`, for a service with places: it registers the entities in its feature, runs
 * the migrations with its shard migrations and moves the tables with its tenants. Its databases need the `cube` and
 * `earthdistance` extensions in the provisioning.
 */
export class PlaceTables {
  /** Entities of the places. */
  static readonly entities: readonly EntityClass[] = [PlaceEntity];

  /** Shard migrations of the places, in timestamp order. */
  static readonly shardMigrations: readonly MigrationClass[] = [
    CreatePlaces1794800001501,
  ];

  /** Extensions the shard databases need before the migrations run. */
  static readonly extensions: readonly string[] = ['cube', 'earthdistance'];

  /** Tables of the places with a `tenant_id` column. */
  static readonly tables: readonly string[] = ['places'];
}
