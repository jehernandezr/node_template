import {
  GetCompanyConsoleRoute,
  InterveneCompanySagaRoute,
  ListCompanyMoveTargetsRoute,
  DeleteCompanyRoute,
  type DeleteCompanyRequest,
  MoveCompanyRoute,
  type ListCompanyMoveTargetsRequest,
  type MoveCompanyRequest,
  ReactivateCompanyRoute,
  RevokeMemberSessionsRoute,
  type RevokeMemberSessionsRequest,
  SuspendCompanyRoute,
  type ChangeCompanyStatusRequest,
  type InterveneCompanySagaRequest,
  type CompanyStatus,
  ListCompaniesRoute,
  type CompanyConsole,
  type CompanyPage,
  type GetCompanyConsoleRequest,
  type ListCompaniesRequest,
} from '@contracts/backoffice-api';
import type {
  RevokedSessions,
  TenantDeletionLaunch,
  TenantMoveLaunch,
  TenantMoveTargetList,
} from '@contracts/identity';
import type { SagaInterventionResult } from '@contracts/sagas';
import { ActingUser, type Actor } from '@platform/auth';
import { CurrentActor, Endpoint, Input, Resource } from '@platform/http/nest';
import { BackofficeApiResource } from '../../../shared/enums/backoffice-api-resource.enum.ts';
import { ChangeCompanyStatusUseCase } from '../application/change-company-status.use-case.ts';
import { GetCompanyConsoleUseCase } from '../application/get-company-console.use-case.ts';
import { ListCompaniesUseCase } from '../application/list-companies.use-case.ts';

/**
 * HTTP routes of the company list, the company console, the status changes, moves and closing of a company and its stopped
 * sagas.
 */
@Resource(BackofficeApiResource.Companies)
export class CompaniesController {
  constructor(
    private readonly console: GetCompanyConsoleUseCase,
    private readonly list: ListCompaniesUseCase,
    private readonly status: ChangeCompanyStatusUseCase,
  ) {}

  /**
   * Suspends a company on behalf of the operator.
   * @param input Company and reason.
   * @param actor Operator, authenticated with a backoffice token.
   * @returns The status of the company afterwards.
   */
  @Endpoint(SuspendCompanyRoute)
  suspendCompany(
    @Input() input: ChangeCompanyStatusRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<CompanyStatus> {
    return this.status.suspend({
      tenantId: input.tenantId,
      operatorId: ActingUser.of(actor).userId,
      reason: input.reason,
    });
  }

  /**
   * Reactivates a suspended company on behalf of the operator.
   * @param input Company and reason.
   * @param actor Operator, authenticated with a backoffice token.
   * @returns The status of the company afterwards.
   */
  @Endpoint(ReactivateCompanyRoute)
  reactivateCompany(
    @Input() input: ChangeCompanyStatusRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<CompanyStatus> {
    return this.status.reactivate({
      tenantId: input.tenantId,
      operatorId: ActingUser.of(actor).userId,
      reason: input.reason,
    });
  }

  /**
   * Retries, compensates or resolves a stopped saga of a company on behalf of the operator.
   * @param input Company, saga, decision and reason.
   * @param actor Operator, authenticated with a backoffice token.
   * @returns The saga's status afterwards.
   */
  @Endpoint(InterveneCompanySagaRoute)
  interveneCompanySaga(
    @Input() input: InterveneCompanySagaRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<SagaInterventionResult> {
    return this.status.interveneSaga({
      tenantId: input.tenantId,
      sagaId: input.sagaId,
      intervention: input.intervention,
      operatorId: ActingUser.of(actor).userId,
      reason: input.reason,
    });
  }

  /**
   * Moves a company to another shard group on behalf of a super admin.
   * @param input Company, target group and reason.
   * @param actor Operator, authenticated with a backoffice token.
   * @returns The move and the saga that runs it.
   */
  @Endpoint(MoveCompanyRoute)
  moveCompany(
    @Input() input: MoveCompanyRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<TenantMoveLaunch> {
    return this.status.move({
      tenantId: input.tenantId,
      targetGroup: input.targetGroup,
      operatorId: ActingUser.of(actor).userId,
      reason: input.reason,
    });
  }

  /**
   * Closes a suspended company for good on behalf of a super admin.
   * @param input Company and reason.
   * @param actor Operator, authenticated with a backoffice token.
   * @returns The erasure and the saga that runs it.
   */
  @Endpoint(DeleteCompanyRoute)
  deleteCompany(
    @Input() input: DeleteCompanyRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<TenantDeletionLaunch> {
    return this.status.delete({
      tenantId: input.tenantId,
      operatorId: ActingUser.of(actor).userId,
      reason: input.reason,
    });
  }

  /**
   * Lists the shard groups a company can move to.
   * @param input Company to move.
   * @returns The groups and their regions.
   */
  @Endpoint(ListCompanyMoveTargetsRoute)
  listCompanyMoveTargets(
    @Input() input: ListCompanyMoveTargetsRequest,
  ): Promise<TenantMoveTargetList> {
    return this.status.moveTargets(input.tenantId);
  }

  /**
   * Pages the companies of the region for any platform role.
   * @param input Filters and cursor.
   * @returns The page, partial when a shard did not answer.
   */
  @Endpoint(ListCompaniesRoute)
  listCompanies(@Input() input: ListCompaniesRequest): Promise<CompanyPage> {
    return this.list.execute(input);
  }

  /**
   * Reads the console of a company with the panels the operator's platform roles see.
   * @param input Company to read.
   * @param actor Operator, authenticated with a backoffice token.
   * @returns The console.
   */
  @Endpoint(GetCompanyConsoleRoute)
  getCompanyConsole(
    @Input() input: GetCompanyConsoleRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<CompanyConsole> {
    const operator = ActingUser.of(actor);
    return this.console.execute({
      tenantId: input.tenantId,
      platformRoles: operator.platformRoles,
    });
  }

  /**
   * Revokes every session of a member of a company on behalf of the operator.
   * @param input Company and member.
   * @param actor Operator, authenticated with a backoffice token.
   * @returns How many sessions were closed.
   */
  @Endpoint(RevokeMemberSessionsRoute)
  revokeMemberSessions(
    @Input() input: RevokeMemberSessionsRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<RevokedSessions> {
    return this.status.revokeSessions({
      tenantId: input.tenantId,
      userId: input.userId,
      operatorId: ActingUser.of(actor).userId,
    });
  }
}
