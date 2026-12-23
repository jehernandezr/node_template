import type { MigrationClass } from '@platform/persistence';
import { CreateFiles1797000100000 } from './1797000100000-CreateFiles.ts';
import { AddFileRecordClass1797000100001 } from './1797000100001-AddFileRecordClass.ts';

/** Shard migrations of the files module, in its `MigrationRange.Files` block. */
export const filesModuleShardMigrations: readonly MigrationClass[] = [
  CreateFiles1797000100000,
  AddFileRecordClass1797000100001,
];
