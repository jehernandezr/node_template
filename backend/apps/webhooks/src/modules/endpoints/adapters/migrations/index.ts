import type { MigrationClass } from '@platform/persistence';
import { CreateWebhookEndpoints1797000100000 } from './1797000100000-CreateWebhookEndpoints.ts';
import { CreateWebhookDeliveries1797000100001 } from './1797000100001-CreateWebhookDeliveries.ts';

/** Shard migrations of the endpoints module, in its `MigrationRange.Endpoints` block. */
export const endpointsModuleShardMigrations: readonly MigrationClass[] = [
  CreateWebhookEndpoints1797000100000,
  CreateWebhookDeliveries1797000100001,
];
