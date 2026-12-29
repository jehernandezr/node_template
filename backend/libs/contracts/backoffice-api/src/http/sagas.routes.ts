import {
  Access,
  defineRoute,
  EmptySchema,
  HttpMethod,
  PlatformErrorCode,
} from '@contracts/platform';
import { PlatformRole, SessionGuardErrors } from '@contracts/identity';
import {
  GetSagaRequestSchema,
  RegionSagasSchema,
  SagaDetailSchema,
} from '@contracts/sagas';
import { BackofficeApiRoute } from '../enums/identifiers.enum.ts';

const SAGA_ERRORS = [
  ...SessionGuardErrors,
  PlatformErrorCode.AuthForbidden,
  PlatformErrorCode.DependencyUnavailable,
];

/**
 * `GET /v1/sagas`: the unfinished sagas of every company in the region, newest first, read from the sagas service.
 * An operator acts on one through the company route `InterveneCompanySagaRoute`.
 */
export const ListRegionSagasRoute = defineRoute({
  id: BackofficeApiRoute.ListRegionSagas,
  method: HttpMethod.Get,
  path: '/v1/sagas',
  request: EmptySchema,
  response: RegionSagasSchema,
  errors: SAGA_ERRORS,
  access: Access.authenticated({ platformRoles: Object.values(PlatformRole) }),
  description: 'Lists the unfinished sagas of every company in the region.',
});

/** `GET /v1/sagas/{sagaId}`: a saga with its trace and its step journal; 404 when it does not exist. */
export const GetRegionSagaRoute = defineRoute({
  id: BackofficeApiRoute.GetRegionSaga,
  method: HttpMethod.Get,
  path: '/v1/sagas/{sagaId}',
  request: GetSagaRequestSchema,
  response: SagaDetailSchema,
  errors: [...SAGA_ERRORS, PlatformErrorCode.ResourceNotFound],
  access: Access.authenticated({ platformRoles: Object.values(PlatformRole) }),
  description: 'Reads a saga with its trace and its steps.',
});
