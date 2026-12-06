import { BillingTenantDirectoryCalls } from '@contracts/billing';
import { NotificationsTenantDirectoryCalls } from '@contracts/notifications';
import type { TenantDirectoryCalls } from '@contracts/platform';
import { ReportsTenantDirectoryCalls } from '@contracts/reports';
import { TasksTenantDirectoryCalls } from '@contracts/tasks';

/**
 * The services that store a tenant's data and route it with their own shard directory, in the order in which
 * creation places them. Billing goes last because the step after it opens its account.
 */
export class TenantDirectoryFollowers {
  static readonly ALL: readonly TenantDirectoryCalls[] = [
    TasksTenantDirectoryCalls,
    NotificationsTenantDirectoryCalls,
    ReportsTenantDirectoryCalls,
    BillingTenantDirectoryCalls,
  ];
}
