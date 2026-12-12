import {
  Access,
  defineRoute,
  HttpMethod,
  PlatformErrorCode,
} from '@contracts/platform';
import { SessionGuardErrors } from '@contracts/identity';
import { SagasRoute } from '../enums/identifiers.enum.ts';
import {
  GetSagaRequestSchema,
  SagaSummarySchema,
} from '../schemas/saga.schema.ts';

/** `GET /v1/sagas/{sagaId}`: status of a saga the user requested. */
export const GetSagaRoute = defineRoute({
  id: SagasRoute.GetSaga,
  method: HttpMethod.Get,
  path: '/v1/sagas/{sagaId}',
  request: GetSagaRequestSchema,
  response: SagaSummarySchema,
  errors: [...SessionGuardErrors, PlatformErrorCode.ResourceNotFound],
  access: Access.authenticated(),
  description:
    'Returns the status of a saga the user requested, such as the onboarding of their tenant or the deletion of their account.',
});
