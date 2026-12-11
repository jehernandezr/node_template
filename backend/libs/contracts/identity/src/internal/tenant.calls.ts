import { Compensation, defineCall } from '@contracts/platform';
import { IdentityErrorCode, IdentityCall } from '../enums/identifiers.enum.ts';
import {
  CreateTenantInputSchema,
  ListTenantsInputSchema,
  ReactivateTenantInputSchema,
  SuspendTenantInputSchema,
  TenantCallResultSchema,
  TenantListPageSchema,
  TenantRefInputSchema,
  TenantSummarySchema,
} from '../schemas/tenant.schema.ts';

/**
 * Creates a tenant in provisioning. Its reversal discards it, so the
 * saga does not leave half-made tenants if it fails later.
 */
export const CreateTenantCall = defineCall({
  id: IdentityCall.CreateTenant,
  input: CreateTenantInputSchema,
  output: TenantSummarySchema,
  idempotent: true,
  compensatedBy: IdentityCall.DiscardTenant,
  errors: [IdentityErrorCode.TenantSlugTaken],
  timeoutMs: 3000,
  description: 'Creates a tenant being provisioned with its owner.',
});

/**
 * Discards a tenant that never became active. It is not reverted: the tenant never
 * had business data to recover.
 */
export const DiscardTenantCall = defineCall({
  id: IdentityCall.DiscardTenant,
  input: TenantRefInputSchema,
  output: TenantCallResultSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'Only deletes a tenant being provisioned, which has no business data to restore.',
  errors: [IdentityErrorCode.TenantNotFound],
  timeoutMs: 3000,
  description: 'Discards a tenant being provisioned.',
});

/** Suspends a tenant. Its reversal reactivates it. */
export const SuspendTenantCall = defineCall({
  id: IdentityCall.SuspendTenant,
  input: SuspendTenantInputSchema,
  output: TenantCallResultSchema,
  idempotent: true,
  compensatedBy: IdentityCall.ReactivateTenant,
  errors: [IdentityErrorCode.TenantNotFound],
  timeoutMs: 3000,
  description: 'Suspends a tenant and revokes its tokens.',
});

/** Reactivates a suspended tenant. Its reversal suspends it again. */
export const ReactivateTenantCall = defineCall({
  id: IdentityCall.ReactivateTenant,
  input: ReactivateTenantInputSchema,
  output: TenantCallResultSchema,
  idempotent: true,
  compensatedBy: IdentityCall.SuspendTenant,
  errors: [IdentityErrorCode.TenantNotFound],
  timeoutMs: 3000,
  description: 'Reactivates a suspended tenant.',
});

/**
 * Pages the tenants of the region for the backoffice, walking every shard. A shard that does not answer leaves
 * its tenants out and marks the page partial instead of failing it.
 */
export const ListTenantsCall = defineCall({
  id: IdentityCall.ListTenants,
  input: ListTenantsInputSchema,
  output: TenantListPageSchema,
  idempotent: true,
  mutating: false,
  timeoutMs: 6000,
  description: 'Pages the tenants of the region ordered by slug.',
});
