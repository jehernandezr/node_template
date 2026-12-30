import type { Page } from '@contracts/platform';
import type {
  CustomerGuestMode,
  CustomerSignUpMode,
} from '../enums/customer.enum.ts';
import type { TenantKind, TenantLifecycle } from '../enums/tenant.enum.ts';

/**
 * Tenant visible to its members. `status` is the tenant lifecycle and
 * not the sharding `TenantStatus`, which is why it is called `TenantLifecycle`.
 */
export interface TenantSummary {
  id: string;
  /** Readable identifier in the URL, unique across the whole platform. */
  slug: string;
  name: string;
  /** Region where the tenant's data lives. */
  region: string;
  kind: TenantKind;
  status: TenantLifecycle;
  /** Whether people can sign up by themselves as customers of its business. */
  customerSignUp: CustomerSignUpMode;
  /** Whether people can buy from its business as guests, without an account. */
  customerGuests: CustomerGuestMode;
  /** Days after which the email and name of a guest nobody claimed are erased; `null` keeps them. */
  customerGuestRetentionDays: number | null;
}

/** Creation of a tenant. The server sets the region if the client does not provide it. */
export interface CreateTenantRequest {
  slug: string;
  name: string;
  region?: string;
}

/** Partial changes to the current tenant. */
export interface UpdateTenantRequest {
  name?: string;
  customerSignUp?: CustomerSignUpMode;
  customerGuests?: CustomerGuestMode;
  customerGuestRetentionDays?: number | null;
}

/** Tenant of the user, with the date the user joined. */
export interface MyTenantSummary {
  id: string;
  slug: string;
  name: string;
  kind: TenantKind;
  status: TenantLifecycle;
  joinedAt: string;
}

export type MyTenantPage = Page<MyTenantSummary>;

/** Tenant switch of an open session. */
export interface SwitchTenantRequest {
  tenantId: string;
}

/** Result of suspending, reactivating or discarding a tenant. */
export interface TenantRpcResult {
  tenantId: string;
  status: TenantLifecycle;
}

/** Input of the internal RPC that creates a tenant in provisioning. */
export interface CreateTenantInput {
  tenantId: string;
  slug: string;
  name: string;
  region: string;
  kind: TenantKind;
  ownerUserId: string;
}

/** Input of the internal RPCs that only need the tenant. */
export interface TenantRefInput {
  tenantId: string;
}

/** Input of the internal RPC that pages the tenants of the region, ordered by slug. */
export interface ListTenantsInput {
  /** Only tenants in this lifecycle. */
  status?: TenantLifecycle;
  /** Only tenants whose slug or name contains this text, ignoring case. */
  search?: string;
  limit?: number;
  /** Slug of the last tenant of the previous page. */
  after?: string;
}

/** Tenant in the platform's list of tenants, with the date it was created. */
export interface TenantListItem extends TenantSummary {
  createdAt: string;
}

/** Page of the tenants of the region. `partial` is `true` when a shard did not answer and its tenants are missing. */
export interface TenantListPage extends Page<TenantListItem> {
  partial: boolean;
}

/** How many tenants the region has. `partial` is `true` when a shard did not answer and its tenants are missing. */
export interface TenantCount {
  tenants: number;
  partial: boolean;
}

/** Closing a company for good, which an operator asks for. */
export interface DeleteTenantInput {
  tenantId: string;
  /** Operator who closes it, kept in the saga state. */
  requestedBy: string;
  /** Why it closes, kept on the tenant and in its audit log. */
  reason: string;
}

/** A started tenant deletion: the erasure every service runs and the saga that drives it. */
export interface TenantDeletionLaunch {
  erasureId: string;
  sagaId: string;
}

/** Input of the internal RPC that suspends a tenant. */
export interface SuspendTenantInput {
  tenantId: string;
  /** Why it is suspended, kept on the tenant and in its audit log. */
  reason?: string;
}

/** Input of the internal RPC that reactivates a tenant. */
export interface ReactivateTenantInput {
  tenantId: string;
  /** Why it is reactivated, kept on the tenant and in its audit log. */
  reason?: string;
}

/** Payload of `identity.tenant.created.v1`. */
export interface TenantCreatedPayload {
  tenantId: string;
  slug: string;
  kind: TenantKind;
  region: string;
  /** Initial owner. Missing in tenants seeded by the platform, which are created without an owner. */
  ownerUserId?: string;
  createdAt: string;
}

/** Payload of `identity.tenant.suspended.v1`. */
export interface TenantSuspendedPayload {
  tenantId: string;
  suspendedAt: string;
}

/** Payload of `identity.tenant.reactivated.v1`. */
export interface TenantReactivatedPayload {
  tenantId: string;
  reactivatedAt: string;
}
