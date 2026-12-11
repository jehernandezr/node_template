import type {
  CompanyBilling,
  CompanyPage,
  CompanyServicePlacement,
  CompanyServiceSagas,
} from '@contracts/backoffice-api';
import {
  CompanyPanels,
  type CompanyFilter,
} from '../../ports/company-panels.ts';

/** Answers a fixed company page and fixed panels, and records what was read. */
export class FixedCompanyPanels extends CompanyPanels {
  static readonly PLACEMENTS: CompanyServicePlacement[] = [
    { service: 'tasks', available: false, placement: null },
  ];
  static readonly SAGAS: CompanyServiceSagas[] = [
    { service: 'identity', available: true, sagas: [] },
  ];
  static readonly BILLING: CompanyBilling = { available: true, summary: null };

  static readonly COMPANIES: CompanyPage = {
    items: [],
    nextCursor: null,
    partial: true,
  };

  readonly read: string[] = [];
  readonly filters: CompanyFilter[] = [];

  override async companies(filter: CompanyFilter): Promise<CompanyPage> {
    this.filters.push(filter);
    return FixedCompanyPanels.COMPANIES;
  }

  override async placements(): Promise<CompanyServicePlacement[]> {
    this.read.push('placements');
    return FixedCompanyPanels.PLACEMENTS;
  }

  override async sagas(): Promise<CompanyServiceSagas[]> {
    this.read.push('sagas');
    return FixedCompanyPanels.SAGAS;
  }

  override async billing(): Promise<CompanyBilling> {
    this.read.push('billing');
    return FixedCompanyPanels.BILLING;
  }
}
