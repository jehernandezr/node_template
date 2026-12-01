import type { MigrationReport } from '@platform/persistence';
import type { ShardRegistration } from '@platform/sharding';
import type { MigrationTarget } from './migration-target.enum.js';

/**
 * Result of `ServiceMigrator.run`: one entry per migrated database, in the order they were migrated, and the shards
 * registered in the catalog directory after the catalog migration.
 */
export interface ServiceMigrationReport {
  readonly target: MigrationTarget;
  readonly databases: readonly MigrationReport[];
  /** One entry per declared shard when the catalog was migrated; empty for the shards target. */
  readonly registrations: readonly ShardRegistration[];
}
