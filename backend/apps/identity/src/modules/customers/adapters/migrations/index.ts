import type { MigrationClass } from '@platform/persistence';
import { CreateCustomerAccounts1795001400000 } from './1795001400000-CreateCustomerAccounts.ts';
import { CreateCustomerAccess1795001400001 } from './1795001400001-CreateCustomerAccess.ts';

/** Shard migrations of the customers module, in its `MigrationRange.Customers` block. */
export const customersModuleShardMigrations: readonly MigrationClass[] = [
  CreateCustomerAccounts1795001400000,
  CreateCustomerAccess1795001400001,
];
