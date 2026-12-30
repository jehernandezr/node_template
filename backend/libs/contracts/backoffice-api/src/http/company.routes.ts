import {
  Access,
  defineRoute,
  EmptySchema,
  HttpMethod,
  PlatformErrorCode,
} from '@contracts/platform';
import {
  IdentityErrorCode,
  MfaRules,
  PlatformRole,
  RevokedSessionsSchema,
  SessionGuardErrors,
  TenantDeletionLaunchSchema,
  TenantMoveLaunchSchema,
  TenantMoveTargetListSchema,
} from '@contracts/identity';
import { SagaInterventionResultSchema } from '@contracts/sagas';
import { BackofficeApiRoute } from '../enums/identifiers.enum.ts';
import {
  RegionOverviewSchema,
  ChangeCompanyStatusRequestSchema,
  CompanyConsoleSchema,
  CompanyPageSchema,
  CompanyStatusSchema,
  GetCompanyConsoleRequestSchema,
  InterveneCompanySagaRequestSchema,
  ListCompaniesRequestSchema,
  ListCompanyMoveTargetsRequestSchema,
  DeleteCompanyRequestSchema,
  MoveCompanyRequestSchema,
  RevokeMemberSessionsRequestSchema,
} from '../schemas/company-console.schema.ts';

/**
 * `GET /v1/companies/{tenantId}`: the company console, read from the internal API of each service. A service
 * that does not answer marks its panel entry unavailable instead of failing the page; a company identity does not
 * have answers not found.
 */
export const GetCompanyConsoleRoute = defineRoute({
  id: BackofficeApiRoute.GetCompanyConsole,
  method: HttpMethod.Get,
  path: '/v1/companies/{tenantId}',
  request: GetCompanyConsoleRequestSchema,
  response: CompanyConsoleSchema,
  errors: [
    ...SessionGuardErrors,
    PlatformErrorCode.AuthForbidden,
    PlatformErrorCode.ResourceNotFound,
  ],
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

/**
 * `POST /v1/companies/{tenantId}/members/{userId}/sessions/revoke`: closes every session of a member, in every company,
 * through identity, so every token issued before now stops working; the incident runbook uses it for forged tokens.
 * Revoking again closes what was opened since.
 */
export const RevokeMemberSessionsRoute = defineRoute({
  id: BackofficeApiRoute.RevokeMemberSessions,
  method: HttpMethod.Post,
  path: '/v1/companies/{tenantId}/members/{userId}/sessions/revoke',
  request: RevokeMemberSessionsRequestSchema,
  response: RevokedSessionsSchema,
  errors: [...STATUS_CHANGE_ERRORS],
  access: Access.authenticated({ platformRoles: STATUS_CHANGE_ROLES }),
  description: 'Revokes every session of a member of a company as compromised.',
});

const SUPER_ADMIN_ROLES = [PlatformRole.SuperAdmin];

/**
 * `POST /v1/companies/{tenantId}/move`: moves a company to another shard group through identity, which records the
 * operator and the reason in its move log and starts the `MoveTenant` saga. A company that cannot move, or that is
 * already moving, answers a conflict; a group that is not a target answers invalid input. Only a super admin moves.
 */
export const MoveCompanyRoute = defineRoute({
  id: BackofficeApiRoute.MoveCompany,
  method: HttpMethod.Post,
  path: '/v1/companies/{tenantId}/move',
  request: MoveCompanyRequestSchema,
  response: TenantMoveLaunchSchema,
  errors: [
    ...STATUS_CHANGE_ERRORS,
    PlatformErrorCode.ConflictVersionMismatch,
    PlatformErrorCode.ValidationInvalidInput,
  ],
  access: Access.authenticated({ platformRoles: SUPER_ADMIN_ROLES }),
  description:
    'Moves a company to another shard group with a reason for the move log.',
});

/**
 * `POST /v1/companies/{tenantId}/delete`: closes a suspended company for good through identity, which starts the
 * `DeleteTenant` saga with the operator and the reason: billing archives its invoices, and every service erases it,
 * keeping the files under a legal lock. A company that is not a suspended organization, or whose members belong to
 * other companies, answers a conflict. Only a super admin with a recent MFA closes one.
 */
export const DeleteCompanyRoute = defineRoute({
  id: BackofficeApiRoute.DeleteCompany,
  method: HttpMethod.Post,
  path: '/v1/companies/{tenantId}/delete',
  request: DeleteCompanyRequestSchema,
  response: TenantDeletionLaunchSchema,
  errors: [
    ...STATUS_CHANGE_ERRORS,
    IdentityErrorCode.MfaStepUpRequired,
    PlatformErrorCode.ConflictVersionMismatch,
  ],
  access: Access.authenticated({
    platformRoles: SUPER_ADMIN_ROLES,
    mfaMaxAgeMinutes: MfaRules.stepUpMaxAgeMinutes,
  }),
  description: 'Closes a suspended company for good with a reason.',
});

/**
 * `GET /v1/companies/{tenantId}/move-targets`: the shard groups a company can move to, read from identity, without the
 * group it lives in.
 */
export const ListCompanyMoveTargetsRoute = defineRoute({
  id: BackofficeApiRoute.ListCompanyMoveTargets,
  method: HttpMethod.Get,
  path: '/v1/companies/{tenantId}/move-targets',
  request: ListCompanyMoveTargetsRequestSchema,
  response: TenantMoveTargetListSchema,
  errors: [
    ...SessionGuardErrors,
    PlatformErrorCode.AuthForbidden,
    PlatformErrorCode.DependencyUnavailable,
  ],
  access: Access.authenticated({ platformRoles: SUPER_ADMIN_ROLES }),
  description: 'Lists the shard groups a company can move to.',
});

/**
 * `GET /v1/overview`: the counts of the region for the backoffice home. Every platform role reads it; the
 * microfrontend shows each one only the counts of its screens.
 */
export const GetOverviewRoute = defineRoute({
  id: BackofficeApiRoute.GetOverview,
  method: HttpMethod.Get,
  path: '/v1/overview',
  request: EmptySchema,
  response: RegionOverviewSchema,
  errors: [...SessionGuardErrors, PlatformErrorCode.AuthForbidden],
  access: Access.authenticated({ platformRoles: Object.values(PlatformRole) }),
  description:
    'Counts the tenants, the sagas that need a person and the dead-lettered messages of the region.',
});
