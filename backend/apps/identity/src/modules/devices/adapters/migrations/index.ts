import type { MigrationClass } from '@platform/persistence';
import { CreateDevices1795000400000 } from './1795000400000-CreateDevices.ts';

export const devicesShardMigrations: readonly MigrationClass[] = [
  CreateDevices1795000400000,
];
