import type { MigrationClass } from '@platform/persistence';
import { invoiceShardMigrations } from '../modules/invoices/adapters/persistence/migrations/index.js';
import { paymentShardMigrations } from '../modules/payments/adapters/persistence/migrations/index.js';
import { subscriptionShardMigrations } from '../modules/subscriptions/adapters/persistence/migrations/index.js';
import { usageShardMigrations } from '../modules/usage/adapters/persistence/migrations/index.js';
// generated:modules:imports

/** Billing shard migrations, in module order. */
export const billingShardMigrations: readonly MigrationClass[] = [
  ...subscriptionShardMigrations,
  ...usageShardMigrations,
  ...invoiceShardMigrations,
  ...paymentShardMigrations,
  // generated:modules
];
