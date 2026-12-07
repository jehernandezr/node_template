import type { MigrationClass } from '@platform/persistence';
import { CreateNotificationDeliveries1796100300000 } from './1796100300000-CreateNotificationDeliveries.ts';

export const dispatchShardMigrations: readonly MigrationClass[] = [
  CreateNotificationDeliveries1796100300000,
];
