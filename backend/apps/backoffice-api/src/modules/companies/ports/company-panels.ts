import type { TenantLifecycle } from '@contracts/identity';
import type {
  CompanyBilling,
  CompanyPage,
  CompanyProfile,
  CompanyServicePlacement,
  CompanyServiceSagas,
} from '@contracts/backoffice-api';

/** Filters of the company list, as the service that owns the companies takes them. */
export interface CompanyFilter {
  readonly status?: TenantLifecycle;
  readonly search?: string;
  readonly limit?: number;
  readonly after?: string;
}

/** Reads the company list and each panel of the company console from the services that own their data. */
export abstract class CompanyPanels {
  /**
   * One page of the companies of the region, ordered by slug.
   * @param filter Lifecycle, text, cursor and page size.
   * @returns The page, partial when a shard did not answer.
   * @throws PeerUnavailableError if identity does not answer.
   */
  abstract companies(filter: CompanyFilter): Promise<CompanyPage>;

  /**
   * The company as identity holds it.
   * @param tenantId Company to read.
   * @returns The company, marked unavailable when identity did not answer.
   * @throws CompanyNotFoundError if identity does not have the company.
   */
  abstract company(tenantId: string): Promise<CompanyProfile>;

  /**
   * Where every service routes the company.
   * @param tenantId Company to read.
   * @returns One entry per service, marked unavailable when it did not answer.
   */
  abstract placements(tenantId: string): Promise<CompanyServicePlacement[]>;

  /**
   * The unfinished sagas of the company in every service.
   * @param tenantId Company to read.
   * @returns One entry per service, marked unavailable when it did not answer.
   */
  abstract sagas(tenantId: string): Promise<CompanyServiceSagas[]>;

  /**
   * The plan, usage and open invoices of the company.
   * @param tenantId Company to read.
   * @returns The summary, `null` inside when the company has no subscription.
   */
  abstract billing(tenantId: string): Promise<CompanyBilling>;
}
