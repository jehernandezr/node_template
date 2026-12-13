import {
  Access,
  defineRoute,
  HttpMethod,
  PlatformErrorCode,
} from '@contracts/platform';
import { PlatformRole, SessionGuardErrors } from '@contracts/identity';
import { SagaInterventionResultSchema } from '@contracts/sagas';
import { BackofficeApiRoute } from '../enums/identifiers.enum.ts';
import {
  ChangeCompanyStatusRequestSchema,
  CompanyConsoleSchema,
  CompanyPageSchema,
  CompanyStatusSchema,
  GetCompanyConsoleRequestSchema,
  InterveneCompanySagaRequestSchema,
  ListCompaniesRequestSchema,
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

/**
 * `GET /v1/companies`: the companies of the region ordered by slug, read from identity's tenants on every shard.
 * A shard that does not answer leaves its companies out and marks the page partial.
 */
export const ListCompaniesRoute = defineRoute({
  id: BackofficeApiRoute.ListCompanies,
  method: HttpMethod.Get,
  path: '/v1/companies',
  request: ListCompaniesRequestSchema,
  response: CompanyPageSchema,
  errors: [
    ...SessionGuardErrors,
    PlatformErrorCode.AuthForbidden,
    PlatformErrorCode.DependencyUnavailable,
  ],
  access: Access.authenticated({ platformRoles: Object.values(PlatformRole) }),
  description: 'Pages the companies of the region for the backoffice.',
});

const STATUS_CHANGE_ERRORS = [
  ...SessionGuardErrors,
  PlatformErrorCode.AuthForbidden,
  PlatformErrorCode.ResourceNotFound,
  PlatformErrorCode.DependencyUnavailable,
] as const;

const STATUS_CHANGE_ROLES = [PlatformRole.SuperAdmin, PlatformRole.Support];

/**
 * `POST /v1/companies/{tenantId}/suspend`: suspends a company through identity, which rejects its tokens. The reason
 * stays on the company and, with the operator as actor, in its audit log. Suspending a suspended company changes nothing.
 */
export const SuspendCompanyRoute = defineRoute({
  id: BackofficeApiRoute.SuspendCompany,
  method: HttpMethod.Post,
  path: '/v1/companies/{tenantId}/suspend',
  request: ChangeCompanyStatusRequestSchema,
  response: CompanyStatusSchema,
  errors: [...STATUS_CHANGE_ERRORS],
  access: Access.authenticated({ platformRoles: STATUS_CHANGE_ROLES }),
  description: 'Suspends a company with a reason for the audit log.',
});

/**
 * `POST /v1/companies/{tenantId}/reactivate`: reactivates a suspended company through identity, with the reason and
 * the operator in its audit log. Reactivating an active company changes nothing.
 */
export const ReactivateCompanyRoute = defineRoute({
  id: BackofficeApiRoute.ReactivateCompany,
  method: HttpMethod.Post,
  path: '/v1/companies/{tenantId}/reactivate',
  request: ChangeCompanyStatusRequestSchema,
  response: CompanyStatusSchema,
  errors: [...STATUS_CHANGE_ERRORS],
  access: Access.authenticated({ platformRoles: STATUS_CHANGE_ROLES }),
  description:
    'Reactivates a suspended company with a reason for the audit log.',
});

/**
 * `POST /v1/companies/{tenantId}/sagas/{sagaId}/intervene`: retries, compensates or resolves a saga of the company
 * that waits for a person, through the sagas service. A saga that no longer waits, or that cannot be undone from where
 * it stopped, answers a conflict: the console shows a stale status.
 */
export const InterveneCompanySagaRoute = defineRoute({
  id: BackofficeApiRoute.InterveneCompanySaga,
  method: HttpMethod.Post,
  path: '/v1/companies/{tenantId}/sagas/{sagaId}/intervene',
  request: InterveneCompanySagaRequestSchema,
  response: SagaInterventionResultSchema,
  errors: [...STATUS_CHANGE_ERRORS, PlatformErrorCode.ConflictVersionMismatch],
  access: Access.authenticated({ platformRoles: STATUS_CHANGE_ROLES }),
  description:
    'Retries, compensates or resolves a stopped saga of a company with a reason.',
});
