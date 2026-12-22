import {
  AgreementListSchema,
  AgreementVersionViewSchema,
  PublishAgreementVersionInputSchema,
} from '@contracts/agreements';
import {
  Access,
  defineRoute,
  EmptySchema,
  HttpMethod,
  PlatformErrorCode,
} from '@contracts/platform';
import { PlatformRole, SessionGuardErrors } from '@contracts/identity';
import { BackofficeApiRoute } from '../enums/identifiers.enum.ts';

const AGREEMENT_ERRORS = [
  ...SessionGuardErrors,
  PlatformErrorCode.AuthForbidden,
  PlatformErrorCode.DependencyUnavailable,
];

/** `GET /v1/agreements`: every agreement with its versions, read from the agreements service. */
export const ListAgreementsRoute = defineRoute({
  id: BackofficeApiRoute.ListAgreements,
  method: HttpMethod.Get,
  path: '/v1/agreements',
  request: EmptySchema,
  response: AgreementListSchema,
  errors: AGREEMENT_ERRORS,
  access: Access.authenticated({ platformRoles: Object.values(PlatformRole) }),
  description: 'Lists every agreement with its versions.',
});

/**
 * `POST /v1/agreements/versions`: publishes an immutable version of an agreement, creating the agreement on its first
 * one. A key that names an agreement of another kind, or a version that takes effect before the latest, answers 409
 * `PLATFORM.CONFLICT.VERSION_MISMATCH` with the agreements code in `details.cause`. Only a super admin publishes.
 */
export const PublishAgreementVersionRoute = defineRoute({
  id: BackofficeApiRoute.PublishAgreementVersion,
  method: HttpMethod.Post,
  path: '/v1/agreements/versions',
  request: PublishAgreementVersionInputSchema,
  response: AgreementVersionViewSchema,
  successStatus: 201,
  errors: [...AGREEMENT_ERRORS, PlatformErrorCode.ConflictVersionMismatch],
  access: Access.authenticated({ platformRoles: [PlatformRole.SuperAdmin] }),
  description: 'Publishes a version of an agreement.',
});
