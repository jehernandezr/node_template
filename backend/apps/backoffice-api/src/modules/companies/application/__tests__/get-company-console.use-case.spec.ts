import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { PlatformRole } from '@contracts/identity';
import { FixedCompanyPanels } from '../../__tests__/utils/fixed-company-panels.ts';
import { GetCompanyConsoleUseCase } from '../get-company-console.use-case.ts';

const ids = new SequentialIdGenerator();

const TENANT = ids.next().toString();
const { COMPANY, PLACEMENTS, SAGAS, BILLING } = FixedCompanyPanels;

describe('GetCompanyConsoleUseCase', () => {
  it('reads every panel for a super admin', async () => {
    const panels = new FixedCompanyPanels();

    const console = await new GetCompanyConsoleUseCase(panels).execute({
      tenantId: TENANT,
      platformRoles: [PlatformRole.SuperAdmin],
    });

    expect(console).toEqual({
      tenantId: TENANT,
      company: COMPANY,
      placements: PLACEMENTS,
      sagas: SAGAS,
      billing: BILLING,
    });
  });

  it('does not read the billing of a support operator', async () => {
    const panels = new FixedCompanyPanels();

    const console = await new GetCompanyConsoleUseCase(panels).execute({
      tenantId: TENANT,
      platformRoles: [PlatformRole.Support],
    });

    expect(console.billing).toBeNull();
    expect(panels.read.sort()).toEqual(['placements', 'sagas']);
  });

  it('reads only the billing of a finance operator', async () => {
    const panels = new FixedCompanyPanels();

    const console = await new GetCompanyConsoleUseCase(panels).execute({
      tenantId: TENANT,
      platformRoles: [PlatformRole.Finance],
    });

    expect(console).toEqual({
      tenantId: TENANT,
      company: COMPANY,
      placements: null,
      sagas: null,
      billing: BILLING,
    });
  });
});
