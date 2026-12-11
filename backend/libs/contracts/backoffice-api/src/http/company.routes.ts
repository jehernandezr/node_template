import {
  Access,
  defineRoute,
  HttpMethod,
  PlatformErrorCode,
} from '@contracts/platform';
import { PlatformRole, SessionGuardErrors } from '@contracts/identity';
import { BackofficeApiRoute } from '../enums/identifiers.enum.ts';
import {
  CompanyConsoleSchema,
  GetCompanyConsoleRequestSchema,
} from '../schemas/company-console.schema.ts';

/**
 * `GET /v1/companies/{tenantId}`: the company console, read from the internal API of each service. A service
 * that does not answer marks its panel entry unavailable instead of failing the page.
 */
export const GetCompanyConsoleRoute = defineRoute({
  id: BackofficeApiRoute.GetCompanyConsole,
  method: HttpMethod.Get,
  path: '/v1/companies/{tenantId}',
  request: GetCompanyConsoleRequestSchema,
  response: CompanyConsoleSchema,
  errors: [...SessionGuardErrors, PlatformErrorCode.AuthForbidden],
  access: Access.authenticated({ platformRoles: Object.values(PlatformRole) }),
  description:
    'Reads the placement, unfinished sagas and billing of a company for the backoffice.',
});
