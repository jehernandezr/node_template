import type { MigrationClass } from '@platform/persistence';
import { CreateTenants1795000800000 } from './1795000800000-CreateTenants.ts';
import { CreateTenantLookup1795000800001 } from './1795000800001-CreateTenantLookup.ts';
import { EnableTenantsTenantIsolation1795000800002 } from './1795000800002-EnableTenantsTenantIsolation.ts';
import { AddTenantPlanFeatures1795000800003 } from './1795000800003-AddTenantPlanFeatures.ts';
import { AddTenantCustomerSignUp1795000800004 } from './1795000800004-AddTenantCustomerSignUp.ts';
import { AddTenantCustomerGuests1795000800005 } from './1795000800005-AddTenantCustomerGuests.ts';
import { AddTenantCustomerGuestRetention1795000800006 } from './1795000800006-AddTenantCustomerGuestRetention.ts';

export const tenantsShardMigrations: readonly MigrationClass[] = [
  CreateTenants1795000800000,
  EnableTenantsTenantIsolation1795000800002,
  AddTenantPlanFeatures1795000800003,
  AddTenantCustomerSignUp1795000800004,
  AddTenantCustomerGuests1795000800005,
  AddTenantCustomerGuestRetention1795000800006,
];
export const tenantsCatalogMigrations: readonly MigrationClass[] = [
  CreateTenantLookup1795000800001,
];
