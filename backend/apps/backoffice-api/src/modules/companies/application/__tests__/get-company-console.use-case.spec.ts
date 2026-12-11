import type {
  CompanyBilling,
  CompanyServicePlacement,
  CompanyServiceSagas,
} from '@contracts/backoffice-api';
import { PlatformRole } from '@contracts/identity';
import { CompanyPanels } from '../../ports/company-panels.ts';
import { GetCompanyConsoleUseCase } from '../get-company-console.use-case.ts';

const TENANT = '0193f1c2-0000-7000-8000-00000000aaaa';
const PLACEMENTS: CompanyServicePlacement[] = [
  { service: 'tasks', available: false, placement: null },
];
const SAGAS: CompanyServiceSagas[] = [
  { service: 'identity', available: true, sagas: [] },
];
const BILLING: CompanyBilling = { available: true, summary: null };

/** Answers fixed panels and records which ones were read. */
class FixedPanels extends CompanyPanels {
  readonly read: string[] = [];

  override async placements(): Promise<CompanyServicePlacement[]> {
    this.read.push('placements');
    return PLACEMENTS;
  }

  override async sagas(): Promise<CompanyServiceSagas[]> {
    this.read.push('sagas');
    return SAGAS;
  }

  override async billing(): Promise<CompanyBilling> {
    this.read.push('billing');
    return BILLING;
  }
}

describe('GetCompanyConsoleUseCase', () => {
  it('reads every panel for a super admin', async () => {
    const panels = new FixedPanels();

    const console = await new GetCompanyConsoleUseCase(panels).execute({
      tenantId: TENANT,
      platformRoles: [PlatformRole.SuperAdmin],
    });

    expect(console).toEqual({
      tenantId: TENANT,
      placements: PLACEMENTS,
      sagas: SAGAS,
      billing: BILLING,
    });
  });

  it('does not read the billing of a support operator', async () => {
    const panels = new FixedPanels();

    const console = await new GetCompanyConsoleUseCase(panels).execute({
      tenantId: TENANT,
      platformRoles: [PlatformRole.Support],
    });

    expect(console.billing).toBeNull();
    expect(panels.read.sort()).toEqual(['placements', 'sagas']);
  });

  it('reads only the billing of a finance operator', async () => {
    const panels = new FixedPanels();

    const console = await new GetCompanyConsoleUseCase(panels).execute({
      tenantId: TENANT,
      platformRoles: [PlatformRole.Finance],
    });

    expect(console).toEqual({
      tenantId: TENANT,
      placements: null,
      sagas: null,
      billing: BILLING,
    });
  });
});
