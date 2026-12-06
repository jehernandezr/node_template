import type { MigrationClass } from '@platform/persistence';
import { CreateNotifications1796100200000 } from './1796100200000-CreateNotifications.ts';
import { AddNotificationsHomeTenant1796100200001 } from './1796100200001-AddNotificationsHomeTenant.ts';

export const inboxShardMigrations: readonly MigrationClass[] = [
  CreateNotifications1796100200000,
  AddNotificationsHomeTenant1796100200001,
];
