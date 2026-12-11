import {
  AuthMethodReference,
  PlatformRole,
  TenantLifecycle,
  TokenAudience,
} from '@contracts/identity';
import type { UserActor } from '@platform/auth';
import { ActorType } from '@platform/observability';
import { FixedCompanyPanels } from '../../__tests__/utils/fixed-company-panels.ts';
import { GetCompanyConsoleUseCase } from '../../application/get-company-console.use-case.ts';
import { ListCompaniesUseCase } from '../../application/list-companies.use-case.ts';
import { CompaniesController } from '../companies.controller.ts';

const TENANT = '0193f1c2-0000-7000-8000-00000000aaaa';

function operator(platformRoles: PlatformRole[]): UserActor {
  return {
    kind: ActorType.User,
    userId: '0193f1c2-0000-7000-8000-0000000000a1',
    tenantId: '0193f1c2-0000-7000-8000-0000000000b1',
    homeTenantId: '0193f1c2-0000-7000-8000-0000000000b1',
    sessionId: '0193f1c2-0000-7000-8000-0000000000c1',
    audience: TokenAudience.Backoffice,
    authMethods: [AuthMethodReference.Passkey],
    authTime: 1_767_225_600,
    roles: [],
    platformRoles,
    permissionVersion: '1.1',
    region: 'eu',
    sessionExpiresAt: 1_767_229_200,
    tokenId: 'jti-1',
  };
}

describe('CompaniesController', () => {
  it('reads the console with the platform roles of the operator', async () => {
    const panels = new FixedCompanyPanels();
    const controller = new CompaniesController(
      new GetCompanyConsoleUseCase(panels),
      new ListCompaniesUseCase(panels),
    );

    const console = await controller.getCompanyConsole(
      { tenantId: TENANT },
      operator([PlatformRole.Finance]),
    );

    expect(console).toEqual({
      tenantId: TENANT,
      placements: null,
      sagas: null,
      billing: FixedCompanyPanels.BILLING,
    });
  });

  it('refuses a request without a user', async () => {
    const panels = new FixedCompanyPanels();
    const controller = new CompaniesController(
      new GetCompanyConsoleUseCase(panels),
      new ListCompaniesUseCase(panels),
    );

    expect(() =>
      controller.getCompanyConsole({ tenantId: TENANT }, null),
    ).toThrow();
  });

  it('pages the companies with the text of the request as the search', async () => {
    const panels = new FixedCompanyPanels();
    const controller = new CompaniesController(
      new GetCompanyConsoleUseCase(panels),
      new ListCompaniesUseCase(panels),
    );

    const page = await controller.listCompanies({
      q: 'acme',
      status: TenantLifecycle.Active,
      limit: 10,
    });
    await controller.listCompanies({ after: 'acme' });

    expect(page).toBe(FixedCompanyPanels.COMPANIES);
    expect(panels.filters).toEqual([
      { search: 'acme', status: TenantLifecycle.Active, limit: 10 },
      { after: 'acme' },
    ]);
  });
});
