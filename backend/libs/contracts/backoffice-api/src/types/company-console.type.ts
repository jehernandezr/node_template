import type { SagaIntervention } from '@contracts/sagas';
import type { TenantBillingSummary } from '@contracts/billing';
import type {
  TenantLifecycle,
  TenantListItem,
  TenantSummary,
} from '@contracts/identity';
import type {
  Page,
  TenantDirectoryPlacement,
  TenantSaga,
} from '@contracts/platform';

/** Filters and cursor of the list of companies of the region, ordered by slug. */
export interface ListCompaniesRequest {
  status?: TenantLifecycle;
  /** Text the slug or the name contains, ignoring case. */
  q?: string;
  limit?: number;
  after?: string;
}

/** Page of companies of the region, as identity lists its tenants; partial when a shard did not answer. */
export interface CompanyPage extends Page<TenantListItem> {
  partial: boolean;
}

/** Company whose status the operator changes, and why. */
export interface ChangeCompanyStatusRequest {
  tenantId: string;
  /** Kept on the company and in its audit log, with the operator as actor. */
  reason: string;
}

/** Member of a company whose sessions the operator revokes everywhere. */
export interface RevokeMemberSessionsRequest {
  tenantId: string;
  userId: string;
}

/** What an operator decides for a stopped saga of a company, and why. */
export interface InterveneCompanySagaRequest {
  tenantId: string;
  sagaId: string;
  intervention: SagaIntervention;
  reason: string;
}

/** A suspended company an operator closes for good, and why. */
export interface DeleteCompanyRequest {
  tenantId: string;
  /** Kept on the company and in the saga with the operator. */
  reason: string;
}

/** Shard group an operator moves a company to, and why. */
export interface MoveCompanyRequest {
  tenantId: string;
  targetGroup: string;
  /** Kept in identity's move log with the operator. */
  reason: string;
}

/** Company whose move targets are listed. */
export interface ListCompanyMoveTargetsRequest {
  tenantId: string;
}

/** Status of a company after the operator changed it. */
export interface CompanyStatus {
  tenantId: string;
  status: TenantLifecycle;
}

/** Company whose console is read. */
export interface GetCompanyConsoleRequest {
  tenantId: string;
}

/** Where one service routes the company, as its own directory says. */
export interface CompanyServicePlacement {
  service: string;
  /** `false` when the service did not answer; `placement` is then `null`. */
  available: boolean;
  /** `null` when the service does not hold the company or did not answer. */
  placement: TenantDirectoryPlacement | null;
}

/** The unfinished sagas of the company in one service. */
export interface CompanyServiceSagas {
  service: string;
  /** `false` when the service did not answer; `sagas` is then empty. */
  available: boolean;
  sagas: TenantSaga[];
}

/** The company itself, as identity holds it. */
export interface CompanyProfile {
  /** `false` when identity did not answer; `tenant` is then `null`. */
  available: boolean;
  tenant: TenantSummary | null;
}

/** Plan, usage and open invoices of the company. */
export interface CompanyBilling {
  /** `false` when billing did not answer; `summary` is then `null`. */
  available: boolean;
  /** `null` when the company has no subscription or billing did not answer. */
  summary: TenantBillingSummary | null;
}

/**
 * The company console: each panel is `null` when the operator's platform roles do not see it.
 * Placement and sagas are for support, billing for finance; super admins and read-only operators see all.
 */
export interface CompanyConsole {
  tenantId: string;
  /** Seen by every platform role. */
  company: CompanyProfile;
  placements: CompanyServicePlacement[] | null;
  sagas: CompanyServiceSagas[] | null;
  billing: CompanyBilling | null;
}

/**
 * Counts of the region for the backoffice overview. `tenantsPartial` is `true` when a shard did not answer;
 * `sagasNeedingIntervention` counts among the unfinished sagas the sagas service lists.
 */
export interface RegionOverview {
  tenants: number;
  tenantsPartial: boolean;
  sagasNeedingIntervention: number;
  deadLetterMessages: number;
}
