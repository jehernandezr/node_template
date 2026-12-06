import type { MigrationClass } from '@platform/persistence';
import { CreateLoginAttempts1795000300000 } from './1795000300000-CreateLoginAttempts.ts';
import { RecordUnknownSignInAttempts1795000300001 } from './1795000300001-RecordUnknownSignInAttempts.ts';
import { RetainLoginAttemptPartitions1795000300002 } from './1795000300002-RetainLoginAttemptPartitions.ts';

export const authenticationShardMigrations: readonly MigrationClass[] = [
  CreateLoginAttempts1795000300000,
  RecordUnknownSignInAttempts1795000300001,
  RetainLoginAttemptPartitions1795000300002,
];
