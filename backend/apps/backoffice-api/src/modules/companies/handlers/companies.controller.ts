import {
  GetCompanyConsoleRoute,
  InterveneCompanySagaRoute,
  ReactivateCompanyRoute,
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
import type { SagaInterventionResult } from '@contracts/sagas';
import { ActingUser, type Actor } from '@platform/auth';
import { CurrentActor, Endpoint, Input, Resource } from '@platform/http/nest';
import { BackofficeApiResource } from '../../../shared/enums/backoffice-api-resource.enum.ts';
import { ChangeCompanyStatusUseCase } from '../application/change-company-status.use-case.ts';
import { GetCompanyConsoleUseCase } from '../application/get-company-console.use-case.ts';
import { ListCompaniesUseCase } from '../application/list-companies.use-case.ts';

/** HTTP routes of the company list, the company console, the status changes of a company and its stopped sagas. */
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
}
