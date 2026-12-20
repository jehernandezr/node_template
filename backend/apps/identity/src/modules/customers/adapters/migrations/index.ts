import type { MigrationClass } from '@platform/persistence';
import { CreateCustomerAccounts1795001400000 } from './1795001400000-CreateCustomerAccounts.ts';
import { CreateCustomerAccess1795001400001 } from './1795001400001-CreateCustomerAccess.ts';
import { CreateCustomerLogins1795001400002 } from './1795001400002-CreateCustomerLogins.ts';
import { AddCustomerGuests1795001400003 } from './1795001400003-AddCustomerGuests.ts';
import { AddCustomerPhones1795001400004 } from './1795001400004-AddCustomerPhones.ts';
import { CreateCustomerSocialIdentities1795001400005 } from './1795001400005-CreateCustomerSocialIdentities.ts';
import { AddCustomerErasedAt1795001400006 } from './1795001400006-AddCustomerErasedAt.ts';

/** Shard migrations of the customers module, in its `MigrationRange.Customers` block. */
export const customersModuleShardMigrations: readonly MigrationClass[] = [
  CreateCustomerAccounts1795001400000,
  CreateCustomerAccess1795001400001,
  AddCustomerGuests1795001400003,
  AddCustomerPhones1795001400004,
  CreateCustomerSocialIdentities1795001400005,
  AddCustomerErasedAt1795001400006,
];

/** Catalog migrations of the customers module, in its `MigrationRange.Customers` block. */
export const customersModuleCatalogMigrations: readonly MigrationClass[] = [
  CreateCustomerLogins1795001400002,
];
