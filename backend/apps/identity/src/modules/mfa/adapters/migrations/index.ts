import type { MigrationClass } from '@platform/persistence';
import { CreateMfaFactors1795000500000 } from './1795000500000-CreateMfaFactors.ts';
import { ContractOnePendingRecovery1795000500001 } from './1795000500001-ContractOnePendingRecovery.ts';

export const mfaShardMigrations: readonly MigrationClass[] = [
  CreateMfaFactors1795000500000,
  ContractOnePendingRecovery1795000500001,
];
