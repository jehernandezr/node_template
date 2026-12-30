import { Compensation, defineRpc, EmptySchema } from '@contracts/platform';
import { IdentityErrorCode, IdentityRpc } from '../enums/identifiers.enum.ts';
import {
  CreateTenantInputSchema,
  DeleteTenantInputSchema,
  ListTenantsInputSchema,
  ReactivateTenantInputSchema,
  SuspendTenantInputSchema,
  TenantDeletionLaunchSchema,
  TenantRpcResultSchema,
  TenantListPageSchema,
  TenantCountSchema,
  TenantRefInputSchema,
  TenantSummarySchema,
} from '../schemas/tenant.schema.ts';

/**
 * Creates a tenant in provisioning. Its reversal discards it, so the
 * saga does not leave half-made tenants if it fails later.
 */
export const CreateTenantRpc = defineRpc({
  id: IdentityRpc.CreateTenant,
  input: CreateTenantInputSchema,
  output: TenantSummarySchema,
  idempotent: true,
  compensatedBy: IdentityRpc.DiscardTenant,
  errors: [IdentityErrorCode.TenantSlugTaken],
  timeoutMs: 3000,
  description: 'Creates a tenant being provisioned with its owner.',
});

/**
 * Discards a tenant that never became active. It is not reverted: the tenant never
 * had business data to recover.
 */
export const DiscardTenantRpc = defineRpc({
  id: IdentityRpc.DiscardTenant,
  input: TenantRefInputSchema,
  output: TenantRpcResultSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'Only deletes a tenant being provisioned, which has no business data to restore.',
  errors: [IdentityErrorCode.TenantNotFound],
  timeoutMs: 3000,
  description: 'Discards a tenant being provisioned.',
});

/** Suspends a tenant. Its reversal reactivates it. */
export const SuspendTenantRpc = defineRpc({
  id: IdentityRpc.SuspendTenant,
  input: SuspendTenantInputSchema,
  output: TenantRpcResultSchema,
  idempotent: true,
  compensatedBy: IdentityRpc.ReactivateTenant,
  errors: [IdentityErrorCode.TenantNotFound],
  timeoutMs: 3000,
  description: 'Suspends a tenant and revokes its tokens.',
});

/** Reactivates a suspended tenant. Its reversal suspends it again. */
export const ReactivateTenantRpc = defineRpc({
  id: IdentityRpc.ReactivateTenant,
  input: ReactivateTenantInputSchema,
  output: TenantRpcResultSchema,
  idempotent: true,
  compensatedBy: IdentityRpc.SuspendTenant,
  errors: [IdentityErrorCode.TenantNotFound],
  timeoutMs: 3000,
  description: 'Reactivates a suspended tenant.',
});

/**
 * Closes a company for good for an operator: checks it can close and starts the `DeleteTenant` saga, which archives
 * its invoices and erases it from every service.
 */
export const DeleteTenantRpc = defineRpc({
  id: IdentityRpc.DeleteTenant,
  input: DeleteTenantInputSchema,
  output: TenantDeletionLaunchSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'It starts the DeleteTenant saga, which undoes its own steps until the erasure begins and is forward-only after.',
  errors: [
    IdentityErrorCode.TenantNotFound,
    IdentityErrorCode.TenantNotClosable,
    IdentityErrorCode.TenantMembersShared,
  ],
  timeoutMs: 5000,
  description: 'Starts closing a suspended company for good.',
});

/** First step of `DeleteTenant`: a suspended organization becomes `deleting`. Its reversal suspends it again. */
export const BeginTenantDeletionRpc = defineRpc({
  id: IdentityRpc.BeginTenantDeletion,
  input: SuspendTenantInputSchema,
  output: TenantRpcResultSchema,
  idempotent: true,
  compensatedBy: IdentityRpc.CancelTenantDeletion,
  errors: [
    IdentityErrorCode.TenantNotFound,
    IdentityErrorCode.TenantNotClosable,
    IdentityErrorCode.TenantMembersShared,
  ],
  timeoutMs: 5000,
  description: 'Marks a suspended company as being deleted.',
});

/** Undoes `BeginTenantDeletionRpc`: the tenant is suspended again. */
export const CancelTenantDeletionRpc = defineRpc({
  id: IdentityRpc.CancelTenantDeletion,
  input: TenantRefInputSchema,
  output: TenantRpcResultSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'Only runs as compensation of the start of a deletion, before any data is erased: the tenant is suspended again.',
  timeoutMs: 3000,
  description: 'Returns a company being deleted to suspended.',
});

/**
 * Removes a closing tenant from the tenant lists of its members, also those homed elsewhere, and frees its slug, right
 * before every service erases it.
 */
export const DetachTenantRpc = defineRpc({
  id: IdentityRpc.DetachTenant,
  input: TenantRefInputSchema,
  output: TenantRpcResultSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'A forward-only step of the deletion saga, right before the erasure: it is retried until completed.',
  timeoutMs: 5000,
  description: 'Removes a closing company from its members and frees its slug.',
});

/**
 * Pages the tenants of the region for the backoffice, walking every shard. A shard that does not answer leaves
 * its tenants out and marks the page partial instead of failing it.
 */
export const ListTenantsRpc = defineRpc({
  id: IdentityRpc.ListTenants,
  input: ListTenantsInputSchema,
  output: TenantListPageSchema,
  idempotent: true,
  mutating: false,
  timeoutMs: 6000,
  description: 'Pages the tenants of the region ordered by slug.',
});

/** Counts the tenants of the region for the backoffice overview, walking every shard like `ListTenantsRpc`. */
export const CountTenantsRpc = defineRpc({
  id: IdentityRpc.CountTenants,
  input: EmptySchema,
  output: TenantCountSchema,
  idempotent: true,
  mutating: false,
  timeoutMs: 6000,
  description: 'Counts the tenants of the region.',
});

/** Reads one tenant of the region for the backoffice: its slug, name, region, kind and lifecycle. */
export const GetTenantRpc = defineRpc({
  id: IdentityRpc.GetTenant,
  input: TenantRefInputSchema,
  output: TenantSummarySchema,
  errors: [IdentityErrorCode.TenantNotFound],
  idempotent: true,
  mutating: false,
  timeoutMs: 3000,
  description: 'Reads one tenant of the region.',
});
