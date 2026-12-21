import {
  Access,
  defineRoute,
  FeatureFlagChangeResultSchema,
  HttpMethod,
  PlatformErrorCode,
} from '@contracts/platform';
import { PlatformRole, SessionGuardErrors } from '@contracts/identity';
import { BackofficeApiRoute } from '../enums/identifiers.enum.ts';
import {
  PutServiceFlagRequestSchema,
  RemoveServiceFlagRequestSchema,
  ServiceFeatureFlagsSchema,
  ServiceFlagsRequestSchema,
} from '../schemas/feature-flags.schema.ts';

const FLAG_ERRORS = [
  ...SessionGuardErrors,
  PlatformErrorCode.AuthForbidden,
  PlatformErrorCode.ResourceNotFound,
  PlatformErrorCode.DependencyUnavailable,
];

/** `GET /v1/flags/{service}`: the feature flag rules of a service, configured and stored, read from its internal API. */
export const ListServiceFlagsRoute = defineRoute({
  id: BackofficeApiRoute.ListServiceFlags,
  method: HttpMethod.Get,
  path: '/v1/flags/{service}',
  request: ServiceFlagsRequestSchema,
  response: ServiceFeatureFlagsSchema,
  errors: FLAG_ERRORS,
  access: Access.authenticated({ platformRoles: Object.values(PlatformRole) }),
  description: 'Lists the feature flag rules of a service.',
});

/**
 * `PUT /v1/flags/{service}/{flag}`: stores the rule of a feature flag of a service, which every instance applies on
 * its next read. The service answers `read_only` when it reads its rules from the configuration. The operator and the
 * reason go to the log. Only a super admin changes a flag.
 */
export const PutServiceFlagRoute = defineRoute({
  id: BackofficeApiRoute.PutServiceFlag,
  method: HttpMethod.Put,
  path: '/v1/flags/{service}/{flag}',
  request: PutServiceFlagRequestSchema,
  response: FeatureFlagChangeResultSchema,
  errors: FLAG_ERRORS,
  access: Access.authenticated({ platformRoles: [PlatformRole.SuperAdmin] }),
  description: 'Stores the rule of a feature flag of a service.',
});

/**
 * `POST /v1/flags/{service}/{flag}/remove`: removes the stored rule of a feature flag, so its configured rule, if
 * any, applies again. The reason travels in the body, out of the access logs. Only a super admin changes a flag.
 */
export const RemoveServiceFlagRoute = defineRoute({
  id: BackofficeApiRoute.RemoveServiceFlag,
  method: HttpMethod.Post,
  path: '/v1/flags/{service}/{flag}/remove',
  request: RemoveServiceFlagRequestSchema,
  response: FeatureFlagChangeResultSchema,
  errors: FLAG_ERRORS,
  access: Access.authenticated({ platformRoles: [PlatformRole.SuperAdmin] }),
  description: 'Removes the stored rule of a feature flag of a service.',
});
