import { Compensation, defineRpc, EmptySchema } from '@contracts/platform';
import { IdentityErrorCode, IdentityRpc } from '../enums/identifiers.enum.ts';
import {
  CreateTenantInputSchema,
  ListTenantsInputSchema,
  ReactivateTenantInputSchema,
  SuspendTenantInputSchema,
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
