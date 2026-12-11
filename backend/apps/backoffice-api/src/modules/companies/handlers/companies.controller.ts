import {
  GetCompanyConsoleRoute,
  ListCompaniesRoute,
  type CompanyConsole,
  type CompanyPage,
  type GetCompanyConsoleRequest,
  type ListCompaniesRequest,
} from '@contracts/backoffice-api';
import { ActingUser, type Actor } from '@platform/auth';
import { CurrentActor, Endpoint, Input, Resource } from '@platform/http/nest';
import { BackofficeApiResource } from '../../../shared/enums/backoffice-api-resource.enum.ts';
import { GetCompanyConsoleUseCase } from '../application/get-company-console.use-case.ts';
import { ListCompaniesUseCase } from '../application/list-companies.use-case.ts';

/** HTTP routes of the company list and the company console. */
@Resource(BackofficeApiResource.Companies)
export class CompaniesController {
  constructor(
    private readonly console: GetCompanyConsoleUseCase,
    private readonly list: ListCompaniesUseCase,
  ) {}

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
