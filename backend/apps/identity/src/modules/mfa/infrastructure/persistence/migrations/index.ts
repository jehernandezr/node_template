import type { MigrationClass } from '@platform/persistence';
import { CreateMfaFactors1795000500000 } from './1795000500000-CreateMfaFactors.js';
import { OnePendingMfaRecovery1795000500001 } from './1795000500001-OnePendingMfaRecovery.js';

export const mfaShardMigrations: readonly MigrationClass[] = [
  CreateMfaFactors1795000500000,
  OnePendingMfaRecovery1795000500001,
];
