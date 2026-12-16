import {
  ChangePasswordRoute,
  ConfirmEmailChangeRoute,
  CreateTenantRoute,
  InviteUserRoute,
  IssueBackofficeTokenRoute,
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
import { AccessController } from '../modules/access/handlers/access.controller.ts';
import { ApiKeysController } from '../modules/api-keys/handlers/api-keys.controller.ts';
import { AuthenticationController } from '../modules/authentication/handlers/authentication.controller.ts';
import { CustomerAccessController } from '../modules/customers/handlers/customer-access.controller.ts';
import { CustomersController } from '../modules/customers/handlers/customers.controller.ts';
import { DevicesController } from '../modules/devices/handlers/devices.controller.ts';
import { InvitationsController } from '../modules/invitations/handlers/invitations.controller.ts';
import { MfaController } from '../modules/mfa/handlers/mfa.controller.ts';
import { PasskeysController } from '../modules/passkeys/handlers/passkeys.controller.ts';
import { PasswordsController } from '../modules/passwords/handlers/passwords.controller.ts';
import { SessionsController } from '../modules/sessions/handlers/sessions.controller.ts';
import { TenantsController } from '../modules/tenants/handlers/tenants.controller.ts';
import { TokensController } from '../modules/tokens/handlers/tokens.controller.ts';
import { UsersController } from '../modules/users/handlers/users.controller.ts';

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
  CustomersController,
  CustomerAccessController,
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
      IssueBackofficeTokenRoute,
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
