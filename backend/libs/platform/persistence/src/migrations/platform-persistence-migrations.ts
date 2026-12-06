import type { MigrationClass } from '../model/database-set-definition.ts';
import { PlatformAuditLog1794600000002 } from './platform-audit-log.migration.ts';
import { PlatformFunctions1794600000001 } from './platform-functions.migration.ts';
import { PlatformOwnerMaintenance1794600000003 } from './platform-owner-maintenance.migration.ts';
import { PlatformPartitionGuard1794600000004 } from './platform-partition-guard.migration.ts';

/** The layer's own TypeORM migrations for each shard, in order. The service adds them to its own. */
export class PlatformPersistenceMigrations {
  static readonly shard: readonly MigrationClass[] = [
    PlatformFunctions1794600000001,
    PlatformAuditLog1794600000002,
    PlatformOwnerMaintenance1794600000003,
    PlatformPartitionGuard1794600000004,
  ];
}
