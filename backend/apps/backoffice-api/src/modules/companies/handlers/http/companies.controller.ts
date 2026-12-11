import {
  GetCompanyConsoleRoute,
  type CompanyConsole,
  type GetCompanyConsoleRequest,
} from '@contracts/backoffice-api';
import { ActingUser, type Actor } from '@platform/auth';
import { CurrentActor, Endpoint, Input, Resource } from '@platform/http/nest';
import { BackofficeApiResource } from '../../../../shared/enums/backoffice-api-resource.enum.ts';
import { GetCompanyConsoleUseCase } from '../../application/get-company-console.use-case.ts';

/** HTTP routes of the company console. */
@Resource(BackofficeApiResource.Companies)
export class CompaniesController {
  constructor(private readonly console: GetCompanyConsoleUseCase) {}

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
