import type { MigrationClass } from '@platform/persistence';
import { CreateNotificationPreferences1796100100000 } from './1796100100000-CreateNotificationPreferences.ts';
import { AddPreferencesHomeTenant1796100100001 } from './1796100100001-AddPreferencesHomeTenant.ts';

export const preferencesShardMigrations: readonly MigrationClass[] = [
  CreateNotificationPreferences1796100100000,
  AddPreferencesHomeTenant1796100100001,
];
