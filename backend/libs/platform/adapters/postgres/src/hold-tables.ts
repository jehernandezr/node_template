import type { EntityClass, MigrationClass } from '@platform/persistence';
import { UnitClaimEntity } from './entities/unit-claim.entity.ts';
import { CreateUnitClaims1794800001401 } from './migrations/holds/1794800001401-CreateUnitClaims.ts';

/**
 * The shard tables of `TypeOrmUnitClaims`, for a service that holds units: it registers the entities in its feature,
 * runs the migrations with its shard migrations and moves the tables with its tenants.
 */
export class HoldTables {
  /** Entities of the taken units. */
  static readonly entities: readonly EntityClass[] = [UnitClaimEntity];

  /** Shard migrations of the taken units, in timestamp order. */
  static readonly shardMigrations: readonly MigrationClass[] = [
    CreateUnitClaims1794800001401,
  ];

  /** Tables of the taken units with a `tenant_id` column. */
  static readonly tables: readonly string[] = ['unit_claims'];
}
