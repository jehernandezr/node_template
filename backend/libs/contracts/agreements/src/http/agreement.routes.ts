import { Access, defineRoute, HttpMethod } from '@contracts/platform';
import { Permission, SessionGuardErrors } from '@contracts/identity';
import {
  AgreementsErrorCode as E,
  AgreementsRoute,
} from '../enums/identifiers.enum.ts';
import {
  AcceptAgreementRequestSchema,
  AcceptanceCodeViewSchema,
  IssueAcceptanceCodeRequestSchema,
  AcceptanceListSchema,
  AcceptanceViewSchema,
  PendingAgreementsSchema,
  RevokeAgreementRequestSchema,
} from '../schemas/agreement.schema.ts';

const ACCEPT_ERRORS = [
  ...SessionGuardErrors,
  E.VersionNotFound,
  E.VersionNotCurrent,
  E.VersionHashMismatch,
  E.NotInAudience,
  E.WrongSubject,
  E.CodeRequired,
  E.CodeInvalid,
  E.SignatureRequired,
  E.SignatureInvalid,
] as const;

const REVOKE_ERRORS = [
  ...SessionGuardErrors,
  E.AgreementNotFound,
  E.WrongSubject,
  E.NotRevocable,
  E.NotAccepted,
] as const;

/** `GET /v1/agreements/pending`: the versions the person and the active tenant still have to accept. */
export const ListPendingAgreementsRoute = defineRoute({
  id: AgreementsRoute.ListPending,
  method: HttpMethod.Get,
  path: '/v1/agreements/pending',
  response: PendingAgreementsSchema,
  errors: [...SessionGuardErrors],
  access: Access.authenticated(),
  description:
    'Lists the current versions the person and the active tenant have not accepted, each saying whether it already blocks.',
});

/** `GET /v1/agreements/acceptances`: the acceptances of the person and of the active tenant. */
export const ListAcceptancesRoute = defineRoute({
  id: AgreementsRoute.ListAcceptances,
  method: HttpMethod.Get,
  path: '/v1/agreements/acceptances',
  response: AcceptanceListSchema,
  errors: [...SessionGuardErrors],
  access: Access.authenticated(),
  description:
    'Lists the acceptances of the person and of the active tenant, withdrawn ones included.',
});

/** `POST /v1/agreements/versions/{versionId}/acceptances`: the person accepts a version for themselves. */
export const AcceptAgreementRoute = defineRoute({
  id: AgreementsRoute.AcceptForUser,
  method: HttpMethod.Post,
  path: '/v1/agreements/versions/{versionId}/acceptances',
  request: AcceptAgreementRequestSchema,
  response: AcceptanceViewSchema,
  successStatus: 201,
  errors: ACCEPT_ERRORS,
  access: Access.authenticated(),
  description:
    'Records that the person accepted the current version of an agreement that binds each person, with the evidence of the request; repeating it returns the same acceptance.',
});

/** `POST /v1/agreements/versions/{versionId}/tenant-acceptances`: a member accepts a version for the tenant. */
export const AcceptTenantAgreementRoute = defineRoute({
  id: AgreementsRoute.AcceptForTenant,
  method: HttpMethod.Post,
  path: '/v1/agreements/versions/{versionId}/tenant-acceptances',
  request: AcceptAgreementRequestSchema,
  response: AcceptanceViewSchema,
  successStatus: 201,
  errors: ACCEPT_ERRORS,
  access: Access.authenticated({ permissions: [Permission.AgreementsSign] }),
  description:
    'Records that a member who may sign for the active tenant accepted the current version of an agreement that binds the tenant; repeating it returns the same acceptance.',
});

/** `POST /v1/agreements/{agreementId}/revocation`: the person withdraws a revocable consent. */
export const RevokeAgreementRoute = defineRoute({
  id: AgreementsRoute.RevokeForUser,
  method: HttpMethod.Post,
  path: '/v1/agreements/{agreementId}/revocation',
  request: RevokeAgreementRequestSchema,
  response: AcceptanceViewSchema,
  errors: REVOKE_ERRORS,
  access: Access.authenticated(),
  description:
    'Withdraws the person’s consent to a revocable agreement, with immediate effect.',
});

/** `POST /v1/agreements/{agreementId}/tenant-revocation`: a member withdraws a revocable consent of the tenant. */
export const RevokeTenantAgreementRoute = defineRoute({
  id: AgreementsRoute.RevokeForTenant,
  method: HttpMethod.Post,
  path: '/v1/agreements/{agreementId}/tenant-revocation',
  request: RevokeAgreementRequestSchema,
  response: AcceptanceViewSchema,
  errors: REVOKE_ERRORS,
  access: Access.authenticated({ permissions: [Permission.AgreementsSign] }),
  description:
    'Withdraws the active tenant’s consent to a revocable agreement, with immediate effect.',
});

/** `POST /v1/agreements/versions/{versionId}/codes`: sends the person a code to accept a version that needs one. */
export const IssueAcceptanceCodeRoute = defineRoute({
  id: AgreementsRoute.IssueCode,
  method: HttpMethod.Post,
  path: '/v1/agreements/versions/{versionId}/codes',
  request: IssueAcceptanceCodeRequestSchema,
  response: AcceptanceCodeViewSchema,
  successStatus: 201,
  errors: [
    ...SessionGuardErrors,
    E.VersionNotFound,
    E.VersionNotCurrent,
    E.NotInAudience,
    E.CodeNotNeeded,
  ],
  access: Access.authenticated(),
  description:
    'Emails the person a one-time code for the current version of an agreement accepted with a code; each call sends a new code.',
});
