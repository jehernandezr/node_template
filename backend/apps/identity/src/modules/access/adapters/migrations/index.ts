import type { MigrationClass } from '@platform/persistence';
import { CreateTenantAccess1795000900000 } from './1795000900000-CreateTenantAccess.ts';
import { EnableAccessTenantIsolation1795000900001 } from './1795000900001-EnableAccessTenantIsolation.ts';
import { AllowMemberTombstoneMaintenance1795000900002 } from './1795000900002-AllowMemberTombstoneMaintenance.ts';
import { RecordMemberDepartures1795000900003 } from './1795000900003-RecordMemberDepartures.ts';

export const accessShardMigrations: readonly MigrationClass[] = [
  CreateTenantAccess1795000900000,
  EnableAccessTenantIsolation1795000900001,
  AllowMemberTombstoneMaintenance1795000900002,
  RecordMemberDepartures1795000900003,
];
