import {
  ChangePasswordRoute,
  ConfirmEmailChangeRoute,
  CreateTenantRoute,
  InviteUserRoute,
  PasskeyStepUpOptionsRoute,
  PasskeyStepUpVerifyRoute,
  RequestEmailChangeRoute,
  RequestStepUpChallengeRoute,
  StartStepUpRoute,
  VerifyStepUpRoute,
  identityContract,
} from '@contracts/identity';
import { RateLimitTier } from '@platform/http';
import {
  HttpMetadataKey,
  type EndpointMetadata,
  type ResourceMetadata,
} from '@platform/http/nest';
import { AccessController } from '../modules/access/handlers/http/access.controller.js';
import { ApiKeysController } from '../modules/api-keys/handlers/http/api-keys.controller.js';
import { AuthenticationController } from '../modules/authentication/handlers/http/authentication.controller.js';
import { DevicesController } from '../modules/devices/handlers/http/devices.controller.js';
import { InvitationsController } from '../modules/invitations/handlers/http/invitations.controller.js';
import { MfaController } from '../modules/mfa/handlers/http/mfa.controller.js';
import { PasskeysController } from '../modules/passkeys/handlers/http/passkeys.controller.js';
import { PasswordsController } from '../modules/passwords/handlers/http/passwords.controller.js';
import { SagasController } from '../modules/sagas/handlers/http/sagas.controller.js';
import { SessionsController } from '../modules/sessions/handlers/http/sessions.controller.js';
import { TenantsController } from '../modules/tenants/handlers/http/tenants.controller.js';
import { TokensController } from '../modules/tokens/handlers/http/tokens.controller.js';
import { UsersController } from '../modules/users/handlers/http/users.controller.js';

type ControllerClass = abstract new (...args: never[]) => object;

const CONTROLLERS: readonly ControllerClass[] = [
  UsersController,
  PasswordsController,
  AuthenticationController,
  DevicesController,
  MfaController,
  PasskeysController,
  SessionsController,
  TokensController,
  TenantsController,
  AccessController,
  InvitationsController,
  ApiKeysController,
  SagasController,
];

interface StubEndpoint {
  readonly controller: ControllerClass;
  readonly method: string;
  readonly routeId: string;
  readonly rateLimit: RateLimitTier | undefined;
}

/** Each controller method with `@Endpoint`, with the id of its contract route and its explicit rate limit tier. */
function endpointsOf(controller: ControllerClass): StubEndpoint[] {
  const prototype: Record<string, unknown> = controller.prototype as Record<
    string,
    unknown
  >;
  return Object.getOwnPropertyNames(prototype)
    .filter((method) => method !== 'constructor')
    .flatMap((method) => {
      const metadata = Reflect.getMetadata(
        HttpMetadataKey.Endpoint,
        prototype[method] as object,
      ) as EndpointMetadata | undefined;
      return metadata === undefined
        ? []
        : [
            {
              controller,
              method,
              routeId: metadata.route.id,
              rateLimit: metadata.options.rateLimit,
            },
          ];
    });
}

describe('identity routes', () => {
  const endpoints = CONTROLLERS.flatMap(endpointsOf);

  it('covers every route of the identity contract exactly once', () => {
    const declared = endpoints.map((endpoint) => endpoint.routeId);
    const contractIds = Object.values(identityContract.routes).map(
      (route) => route.id,
    );

    expect(new Set(declared).size).toBe(declared.length);
    expect([...declared].sort()).toEqual([...contractIds].sort());
  });

  it('throttles exactly the sensitive routes with the sensitive tier', () => {
    const tiered = endpoints
      .filter((endpoint) => endpoint.rateLimit !== undefined)
      .map((endpoint) => [endpoint.routeId, endpoint.rateLimit]);
    const sensitive = [
      ChangePasswordRoute,
      ConfirmEmailChangeRoute,
      CreateTenantRoute,
      InviteUserRoute,
      PasskeyStepUpOptionsRoute,
      PasskeyStepUpVerifyRoute,
      RequestEmailChangeRoute,
      RequestStepUpChallengeRoute,
      StartStepUpRoute,
      VerifyStepUpRoute,
    ].map((route) => [route.id, RateLimitTier.Sensitive]);

    expect(tiered.sort()).toEqual(sensitive.sort());
  });

  it.each(CONTROLLERS.map((controller) => [controller.name, controller]))(
    '%s declares its resource name',
    (_, controller) => {
      const metadata = Reflect.getMetadata(
        HttpMetadataKey.Resource,
        controller,
      ) as ResourceMetadata | undefined;

      expect(metadata?.name).toEqual(expect.any(String));
    },
  );

  it('gives every controller a different resource name', () => {
    const names = CONTROLLERS.map(
      (controller) =>
        (
          Reflect.getMetadata(
            HttpMetadataKey.Resource,
            controller,
          ) as ResourceMetadata
        ).name,
    );

    expect(new Set(names).size).toBe(CONTROLLERS.length);
  });
});
