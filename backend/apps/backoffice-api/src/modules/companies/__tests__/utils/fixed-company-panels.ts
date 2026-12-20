import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import {
  CustomerGuestMode,
  CustomerSignUpMode,
  TenantKind,
  TenantLifecycle,
} from '@contracts/identity';
import type {
  CompanyBilling,
  CompanyPage,
  CompanyProfile,
  CompanyServicePlacement,
  CompanyServiceSagas,
} from '@contracts/backoffice-api';
import {
  CompanyPanels,
  type CompanyFilter,
} from '../../ports/company-panels.ts';

/** Answers a fixed company page and fixed panels, and records what was read. */
export class FixedCompanyPanels extends CompanyPanels {
  private static readonly ids = new SequentialIdGenerator();
  static readonly PLACEMENTS: CompanyServicePlacement[] = [
    { service: 'tasks', available: false, placement: null },
  ];
  static readonly SAGAS: CompanyServiceSagas[] = [
    { service: 'identity', available: true, sagas: [] },
  ];
  static readonly BILLING: CompanyBilling = { available: true, summary: null };
  static readonly COMPANY: CompanyProfile = {
    available: true,
    tenant: {
      id: FixedCompanyPanels.ids.next().toString(),
      slug: 'acme',
      name: 'Acme',
      region: 'eu-west-1',
      kind: TenantKind.Organization,
      status: TenantLifecycle.Active,
      customerSignUp: CustomerSignUpMode.Closed,
      customerGuests: CustomerGuestMode.Closed,
      customerGuestRetentionDays: null,
    },
  };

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

  override async company(): Promise<CompanyProfile> {
    return FixedCompanyPanels.COMPANY;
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
