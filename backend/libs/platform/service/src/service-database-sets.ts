import {
  platformCatalogEntities,
  platformCatalogMigrations,
  platformShardEntities,
  platformShardMigrations,
} from '@platform/adapters-postgres';
import type { DatabaseSetDefinition } from '@platform/persistence';
import type { ServiceMigrations } from './service-migrations.ts';

/** Adds the platform table entities and migrations (outbox, processed messages, idempotency, shard directory) to the service ones. */
export class ServiceDatabaseSets {
  /**
   * Merges the platform tables and migrations with the service's ones.
   * The platform ones go first: their migrations have the lowest timestamps.
   * @param service Migrations and entities of the service.
   * @returns The shard and catalog sets.
   */
  merge(service: ServiceMigrations): {
    readonly shard: DatabaseSetDefinition;
    readonly catalog: DatabaseSetDefinition;
  } {
    return {
      shard: {
        entities: [
          ...platformShardEntities,
          ...service.shard.entities,
        ],
        migrations: [
          ...platformShardMigrations,
          ...service.shard.migrations,
        ],
      },
      catalog: {
        entities: [
          ...platformCatalogEntities,
          ...service.catalog.entities,
        ],
        migrations: [
          ...platformCatalogMigrations,
          ...service.catalog.migrations,
        ],
      },
    };
  }
}
