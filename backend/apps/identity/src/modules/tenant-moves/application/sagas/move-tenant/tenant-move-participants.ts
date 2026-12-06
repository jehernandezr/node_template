import { BillingTenantMoveCalls } from '@contracts/billing';
import { IdentityTenantMoveCalls } from '@contracts/identity';
import { NotificationsTenantMoveCalls } from '@contracts/notifications';
import type { TenantMoveCalls } from '@contracts/platform';
import { ReportsTenantMoveCalls } from '@contracts/reports';
import { TasksTenantMoveCalls } from '@contracts/tasks';

/** The services that store a tenant's data, in the order in which the saga moves them. */
export class TenantMoveParticipants {
  static readonly ALL: readonly TenantMoveCalls[] = [
    IdentityTenantMoveCalls,
    TasksTenantMoveCalls,
    NotificationsTenantMoveCalls,
    ReportsTenantMoveCalls,
    BillingTenantMoveCalls,
  ];
}
