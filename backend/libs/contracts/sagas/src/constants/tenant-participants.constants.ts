import {
  BillingTenantDirectoryCalls,
  BillingTenantMoveCalls,
} from '@contracts/billing';
import { IdentityTenantMoveCalls } from '@contracts/identity';
import {
  NotificationsTenantDirectoryCalls,
  NotificationsTenantMoveCalls,
} from '@contracts/notifications';
import type {
  TenantDirectoryCalls,
  TenantMoveCalls,
} from '@contracts/platform';
import {
  ReportsTenantDirectoryCalls,
  ReportsTenantMoveCalls,
} from '@contracts/reports';
import {
  TasksTenantDirectoryCalls,
  TasksTenantMoveCalls,
} from '@contracts/tasks';
import {
  SagasTenantDirectoryCalls,
  SagasTenantMoveCalls,
} from '../contract-calls.ts';

/**
 * The services that keep a tenant in their own directory besides identity, which places it: onboarding records the
 * tenant in each one and the identity seed records the region's fixed tenants.
 */
export const TENANT_DIRECTORY_FOLLOWERS: readonly TenantDirectoryCalls[] = [
  TasksTenantDirectoryCalls,
  NotificationsTenantDirectoryCalls,
  ReportsTenantDirectoryCalls,
  BillingTenantDirectoryCalls,
  SagasTenantDirectoryCalls,
];

/** The services that route a tenant, in the order in which a tenant move moves them, identity first. */
export const TENANT_MOVE_PARTICIPANTS: readonly TenantMoveCalls[] = [
  IdentityTenantMoveCalls,
  TasksTenantMoveCalls,
  NotificationsTenantMoveCalls,
  ReportsTenantMoveCalls,
  BillingTenantMoveCalls,
  SagasTenantMoveCalls,
];
