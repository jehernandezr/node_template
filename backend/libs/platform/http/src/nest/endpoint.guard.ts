import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { AccessKind, type RouteDefinition } from '@contracts/platform';
import { ActorGuards, AuthenticationError, type Actor } from '@platform/auth';
import { Clock } from '@platform/kernel';
import { SignatureVerdict, SignatureVerifier } from '@platform/webhooks';
import { ApiVersionPolicy } from '../api-version.policy.ts';
import type { EndpointCall } from '../endpoint-call.ts';
import { AuthMethod } from '../auth-method.enum.ts';
import { DeprecationHeaders } from '../deprecation-headers.ts';
import { EndpointAuthorizer } from '../endpoint-authorizer.ts';
import type { EndpointOptions, ResourceOptions } from '../endpoint-options.ts';
import { HttpHeader } from '../http-header.enum.ts';
import { HttpProblemError } from '../http-problem.error.ts';
import { RateLimitGate } from '../rate-limit-gate.ts';
import { RateLimitTier } from '../rate-limit-tier.enum.ts';
import { RequestAuthenticator } from '../request-authenticator.ts';
import { HttpEndpointReader } from './http-endpoint.reader.ts';
import { HttpRequestKey } from './http-metadata-key.enum.ts';
import type { PipelineRequest } from './pipeline-request.ts';

/**
 * Authenticates (by a token, or by a webhook sender's signature on a signed route), applies the tenant, the rate
 * limit and access, checks the sunset and the API version, and leaves on the request the `EndpointCall` used by the `@CurrentActor()` decorator and the
 * interceptors. Routes without `@Endpoint` pass through untouched.
 */
@Injectable()
export class EndpointGuard implements CanActivate {
  constructor(
    private readonly endpoints: HttpEndpointReader,
    private readonly authenticator: RequestAuthenticator,
    private readonly authorizer: EndpointAuthorizer,
    private readonly gate: RateLimitGate,
    private readonly versions: ApiVersionPolicy,
    private readonly clock: Clock,
    private readonly signatures: SignatureVerifier,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const found = this.endpoints.read(context);
    if (found === null) {
      return true;
    }
    const request = context.switchToHttp().getRequest<PipelineRequest>();
    const client = request[HttpRequestKey.ClientInfo];
    if (client === undefined) {
      throw new Error('ClientInfo missing: OriginPolicyMiddleware did not run');
    }
    const { route, options } = found.endpoint;
    const isSigned = route.access.kind === AccessKind.Signed;
    const isPublic = route.access.kind === AccessKind.Public || isSigned;
    if (isSigned) {
      await this.verifySignature(route, request);
    }

    const actor = isPublic
      ? null
      : await this.authenticator.authenticate(
          request.headers[HttpHeader.Authorization],
          options.auth ?? [AuthMethod.Jwt],
          route.access.kind === AccessKind.Customer,
        );
    if (
      found.resource.options.tenantScoped &&
      !EndpointGuard.hasTenant(actor)
    ) {
      throw HttpProblemError.forbidden([]);
    }

    const tier =
      options.rateLimit ??
      (route.access.kind === AccessKind.Public
        ? RateLimitTier.Auth
        : RateLimitTier.Standard);
    await this.gate.check(tier, RateLimitGate.keyFor(tier, client, actor));

    if (actor !== null) {
      await this.authorizer.authorize(route, actor);
    }
    if (DeprecationHeaders.isSunset(route, this.clock.now())) {
      throw HttpProblemError.versionSunset(route.id);
    }

    const apiVersion = this.versions.resolve(
      request.headers[HttpHeader.ApiVersion],
    );
    this.versions.assertAccepts(apiVersion, options.versions);

    request[HttpRequestKey.Call] = EndpointGuard.callFor(
      route,
      options,
      found.resource.options,
      apiVersion,
      actor,
    );
    return true;
  }

  private async verifySignature(
    route: RouteDefinition,
    request: PipelineRequest,
  ): Promise<void> {
    const verdict = await this.signatures.verify(route.access.source ?? '', {
      headers: request.headers,
      body: request[HttpRequestKey.RawBody] ?? new Uint8Array(),
    });
    if (verdict !== SignatureVerdict.Accepted) {
      throw AuthenticationError.unauthenticated(`webhook ${verdict}`);
    }
  }

  private static hasTenant(actor: Actor | null): boolean {
    if (actor === null || ActorGuards.isSystem(actor)) {
      return false;
    }
    return actor.tenantId !== '';
  }

  private static callFor(
    route: RouteDefinition,
    options: EndpointOptions,
    resource: ResourceOptions,
    apiVersion: string,
    actor: Actor | null,
  ): EndpointCall {
    return {
      route,
      options,
      resource,
      apiVersion,
      ...(actor !== null && { actor }),
    };
  }
}
