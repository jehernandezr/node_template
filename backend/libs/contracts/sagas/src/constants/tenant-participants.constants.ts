import {
  AgreementsTenantDirectoryRpcs,
  AgreementsTenantMoveRpcs,
} from '@contracts/agreements';
import {
  WebhooksTenantDirectoryRpcs,
  WebhooksTenantMoveRpcs,
} from '@contracts/webhooks';
import {
  BillingTenantDirectoryRpcs,
  BillingTenantMoveRpcs,
} from '@contracts/billing';
import {
  FilesTenantDirectoryRpcs,
  FilesTenantMoveRpcs,
} from '@contracts/files';
import { IdentityTenantMoveRpcs } from '@contracts/identity';
import {
  NotificationsTenantDirectoryRpcs,
  NotificationsTenantMoveRpcs,
} from '@contracts/notifications';
import type { TenantDirectoryRpcs, TenantMoveRpcs } from '@contracts/platform';
import {
  ReportsTenantDirectoryRpcs,
  ReportsTenantMoveRpcs,
} from '@contracts/reports';
import {
  TasksTenantDirectoryRpcs,
  TasksTenantMoveRpcs,
} from '@contracts/tasks';
import {
  SagasTenantDirectoryRpcs,
  SagasTenantMoveRpcs,
} from '../contract-rpcs.ts';

/**
 * The services that keep a tenant in their own directory besides identity, which places it: onboarding records the
 * tenant in each one and the identity seed records the region's fixed tenants.
 */
export const TENANT_DIRECTORY_FOLLOWERS: readonly TenantDirectoryRpcs[] = [
  TasksTenantDirectoryRpcs,
  NotificationsTenantDirectoryRpcs,
  ReportsTenantDirectoryRpcs,
  BillingTenantDirectoryRpcs,
  SagasTenantDirectoryRpcs,
  FilesTenantDirectoryRpcs,
  AgreementsTenantDirectoryRpcs,
  WebhooksTenantDirectoryRpcs,
];

/** The services that route a tenant, in the order in which a tenant move moves them, identity first. */
export const TENANT_MOVE_PARTICIPANTS: readonly TenantMoveRpcs[] = [
  IdentityTenantMoveRpcs,
  TasksTenantMoveRpcs,
  NotificationsTenantMoveRpcs,
  ReportsTenantMoveRpcs,
  BillingTenantMoveRpcs,
  SagasTenantMoveRpcs,
  FilesTenantMoveRpcs,
  AgreementsTenantMoveRpcs,
  WebhooksTenantMoveRpcs,
];
