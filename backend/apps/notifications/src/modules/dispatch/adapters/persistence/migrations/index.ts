import type { MigrationClass } from '@platform/persistence';
import { CreateNotificationDeliveries1796100300000 } from './1796100300000-CreateNotificationDeliveries.js';
import { AllowSkippedDeliveries1796100300001 } from './1796100300001-AllowSkippedDeliveries.js';
import { ContractOneDeliveryPerChannel1796100300002 } from './1796100300002-ContractOneDeliveryPerChannel.js';

export const dispatchShardMigrations: readonly MigrationClass[] = [
  CreateNotificationDeliveries1796100300000,
  AllowSkippedDeliveries1796100300001,
  ContractOneDeliveryPerChannel1796100300002,
];
