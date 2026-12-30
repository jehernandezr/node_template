import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import {
  AuthMethodReference,
  PlatformRole,
  TenantLifecycle,
  TokenAudience,
  type RevokedSessions,
  type TenantDeletionLaunch,
  type TenantMoveLaunch,
  type TenantMoveTargetList,
} from '@contracts/identity';
import type { UserActor } from '@platform/auth';
import { ActorType } from '@platform/observability';
import { FixedCompanyPanels } from '../../__tests__/utils/fixed-company-panels.ts';
import { GetCompanyConsoleUseCase } from '../../application/get-company-console.use-case.ts';
import type { CompanyStatus } from '@contracts/backoffice-api';
import { ChangeCompanyStatusUseCase } from '../../application/change-company-status.use-case.ts';
import { ListCompaniesUseCase } from '../../application/list-companies.use-case.ts';
import {
  CompanyActions,
  type CompanyAction,
  type MemberAction,
  type MoveAction,
  type SagaAction,
} from '../../ports/company-actions.ts';
import {
  SagaIntervention,
  type SagaInterventionResult,
} from '@contracts/sagas';
import { TenantSagaStatus } from '@contracts/platform';
import { CompaniesController } from '../companies.controller.ts';

const ids = new SequentialIdGenerator();
const USER_ID = ids.next().toString();
const TENANT_ID = ids.next().toString();

const TENANT = ids.next().toString();

/** Records each action and answers the status it leads to. */
class RecordingCompanyActions extends CompanyActions {
  readonly actions: [string, CompanyAction | MemberAction][] = [];

  override async suspend(action: CompanyAction): Promise<CompanyStatus> {
    this.actions.push(['suspend', action]);
    return { tenantId: action.tenantId, status: TenantLifecycle.Suspended };
  }

  override async reactivate(action: CompanyAction): Promise<CompanyStatus> {
    this.actions.push(['reactivate', action]);
    return { tenantId: action.tenantId, status: TenantLifecycle.Active };
  }

  override async interveneSaga(
    action: SagaAction,
  ): Promise<SagaInterventionResult> {
    this.actions.push(['interveneSaga', action]);
    return { sagaId: action.sagaId, status: TenantSagaStatus.Resolved };
  }

  override async move(action: MoveAction): Promise<TenantMoveLaunch> {
    this.actions.push(['move', action]);
    return { moveId: MOVE, sagaId: MOVE_SAGA };
  }

  override async delete(action: CompanyAction): Promise<TenantDeletionLaunch> {
    this.actions.push(['delete', action]);
    return { erasureId: MOVE, sagaId: MOVE_SAGA };
  }

  override async moveTargets(): Promise<TenantMoveTargetList> {
    return { targets: [{ group: 'sa-group-1', region: 'sa-east-1' }] };
  }

  override async revokeSessions(
    action: MemberAction,
  ): Promise<RevokedSessions> {
    this.actions.push(['revokeSessions', action]);
    return { revoked: 1 };
  }
}

const MOVE = ids.next().toString();
const MOVE_SAGA = ids.next().toString();

function operator(platformRoles: PlatformRole[]): UserActor {
  return {
    kind: ActorType.User,
    userId: USER_ID,
    tenantId: TENANT_ID,
    homeTenantId: TENANT_ID,
    sessionId: ids.next().toString(),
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
  it('acts on a stopped saga with the operator and the reason', async () => {
    const panels = new FixedCompanyPanels();
    const actions = new RecordingCompanyActions();
    const controller = new CompaniesController(
      new GetCompanyConsoleUseCase(panels),
      new ListCompaniesUseCase(panels),
      new ChangeCompanyStatusUseCase(actions),
    );
    const sagaId = ids.next().toString();

    const result = await controller.interveneCompanySaga(
      {
        tenantId: TENANT,
        sagaId,
        intervention: SagaIntervention.Resolve,
        reason: 'Fixed by hand',
      },
      operator([PlatformRole.Support]),
    );

    expect(result).toEqual({ sagaId, status: TenantSagaStatus.Resolved });
    expect(actions.actions).toEqual([
      [
        'interveneSaga',
        {
          tenantId: TENANT,
          sagaId,
          intervention: SagaIntervention.Resolve,
          operatorId: USER_ID,
          reason: 'Fixed by hand',
        },
      ],
    ]);
  });

  it('moves a company with the operator and the reason, and lists its targets', async () => {
    const actions = new RecordingCompanyActions();
    const panels = new FixedCompanyPanels();
    const controller = new CompaniesController(
      new GetCompanyConsoleUseCase(panels),
      new ListCompaniesUseCase(panels),
      new ChangeCompanyStatusUseCase(actions),
    );
    const admin = operator([PlatformRole.SuperAdmin]);

    const launch = await controller.moveCompany(
      { tenantId: TENANT, targetGroup: 'sa-group-1', reason: 'Residency' },
      admin,
    );
    const targets = await controller.listCompanyMoveTargets({
      tenantId: TENANT,
    });

    expect(launch).toEqual({ moveId: MOVE, sagaId: MOVE_SAGA });
    expect(targets.targets.map((target) => target.group)).toEqual([
      'sa-group-1',
    ]);
    expect(actions.actions).toEqual([
      [
        'move',
        {
          tenantId: TENANT,
          targetGroup: 'sa-group-1',
          operatorId: admin.userId,
          reason: 'Residency',
        },
      ],
    ]);
  });

  it('closes a company with the operator and the reason', async () => {
    const actions = new RecordingCompanyActions();
    const panels = new FixedCompanyPanels();
    const controller = new CompaniesController(
      new GetCompanyConsoleUseCase(panels),
      new ListCompaniesUseCase(panels),
      new ChangeCompanyStatusUseCase(actions),
    );
    const admin = operator([PlatformRole.SuperAdmin]);

    const launch = await controller.deleteCompany(
      { tenantId: TENANT, reason: 'Contract ended' },
      admin,
    );

    expect(launch).toEqual({ erasureId: MOVE, sagaId: MOVE_SAGA });
    expect(actions.actions).toEqual([
      [
        'delete',
        {
          tenantId: TENANT,
          operatorId: admin.userId,
          reason: 'Contract ended',
        },
      ],
    ]);
  });

  it('reads the console with the platform roles of the operator', async () => {
    const panels = new FixedCompanyPanels();
    const controller = new CompaniesController(
      new GetCompanyConsoleUseCase(panels),
      new ListCompaniesUseCase(panels),
      new ChangeCompanyStatusUseCase(new RecordingCompanyActions()),
    );

    const console = await controller.getCompanyConsole(
      { tenantId: TENANT },
      operator([PlatformRole.Finance]),
    );

    expect(console).toEqual({
      tenantId: TENANT,
      company: FixedCompanyPanels.COMPANY,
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
      new ChangeCompanyStatusUseCase(new RecordingCompanyActions()),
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
      new ChangeCompanyStatusUseCase(new RecordingCompanyActions()),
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

  it('suspends and reactivates with the operator of the token and the reason', async () => {
    const actions = new RecordingCompanyActions();
    const panels = new FixedCompanyPanels();
    const controller = new CompaniesController(
      new GetCompanyConsoleUseCase(panels),
      new ListCompaniesUseCase(panels),
      new ChangeCompanyStatusUseCase(actions),
    );
    const support = operator([PlatformRole.Support]);

    const suspended = await controller.suspendCompany(
      { tenantId: TENANT, reason: 'Unpaid' },
      support,
    );
    const reactivated = await controller.reactivateCompany(
      { tenantId: TENANT, reason: 'Paid' },
      support,
    );

    expect([suspended.status, reactivated.status]).toEqual([
      TenantLifecycle.Suspended,
      TenantLifecycle.Active,
    ]);
    expect(actions.actions).toEqual([
      [
        'suspend',
        { tenantId: TENANT, operatorId: support.userId, reason: 'Unpaid' },
      ],
      [
        'reactivate',
        { tenantId: TENANT, operatorId: support.userId, reason: 'Paid' },
      ],
    ]);
  });

  it('revokes the sessions of a member with the operator of the token', async () => {
    const actions = new RecordingCompanyActions();
    const panels = new FixedCompanyPanels();
    const controller = new CompaniesController(
      new GetCompanyConsoleUseCase(panels),
      new ListCompaniesUseCase(panels),
      new ChangeCompanyStatusUseCase(actions),
    );
    const support = operator([PlatformRole.Support]);
    const userId = ids.next().toString();

    const result = await controller.revokeMemberSessions(
      { tenantId: TENANT, userId },
      support,
    );

    expect(result).toEqual({ revoked: 1 });
    expect(actions.actions).toEqual([
      [
        'revokeSessions',
        { tenantId: TENANT, userId, operatorId: support.userId },
      ],
    ]);
  });
});
