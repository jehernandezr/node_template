import type {
  CompanyBilling,
  CompanyServicePlacement,
  CompanyServiceSagas,
} from '@contracts/backoffice-api';

/** Reads each panel of the company console from the services that own its data. */
export abstract class CompanyPanels {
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
