import type { TenantBillingSummary } from '@contracts/billing';
import type { TenantDirectoryPlacement, TenantSaga } from '@contracts/platform';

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
  placements: CompanyServicePlacement[] | null;
  sagas: CompanyServiceSagas[] | null;
  billing: CompanyBilling | null;
}
