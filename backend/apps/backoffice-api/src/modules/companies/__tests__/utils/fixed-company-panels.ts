import type {
  CompanyBilling,
  CompanyServicePlacement,
  CompanyServiceSagas,
} from '@contracts/backoffice-api';
import { CompanyPanels } from '../../ports/company-panels.ts';

/** Answers fixed panels and records which ones were read. */
export class FixedCompanyPanels extends CompanyPanels {
  static readonly PLACEMENTS: CompanyServicePlacement[] = [
    { service: 'tasks', available: false, placement: null },
  ];
  static readonly SAGAS: CompanyServiceSagas[] = [
    { service: 'identity', available: true, sagas: [] },
  ];
  static readonly BILLING: CompanyBilling = { available: true, summary: null };

  readonly read: string[] = [];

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
