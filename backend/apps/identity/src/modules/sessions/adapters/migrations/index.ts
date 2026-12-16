import type { MigrationClass } from '@platform/persistence';
import { CreateSessions1795000700000 } from './1795000700000-CreateSessions.ts';
import { AddSessionAudience1795000700001 } from './1795000700001-AddSessionAudience.ts';

export const sessionsShardMigrations: readonly MigrationClass[] = [
  CreateSessions1795000700000,
  AddSessionAudience1795000700001,
];
