import type { InjectionToken, Provider } from '@nestjs/common';
import { ProblemDetailsFactory } from '@contracts/platform';
import {
  AccessEvaluator,
  AccessResolver,
  CustomerAccessResolver,
  AccessTokenVerifier,
  ApiKeyAuthenticator,
} from '@platform/auth';
import { TokenAudience } from '@contracts/identity';
import { Clock, IdempotencyStore } from '@platform/kernel';
import { RateLimiter } from '@platform/rate-limit';
import {
  InMemoryReplayGuard,
  ReplayGuard,
  SignatureVerifier,
  type WebhookSource,
} from '@platform/webhooks';
import { ApiVersionPolicy } from '../api-version.policy.ts';
import { EndpointAuthorizer } from '../endpoint-authorizer.ts';
import { ErrorCatalogRegistry } from '../error-catalog-registry.ts';
import { HttpConfig, type HttpSettings } from '../http.config.ts';
import { HttpRouteRegistry } from '../http-route-registry.ts';
import { JsonBodyReader } from '../json-body-reader.ts';
import type { HttpModuleOptions } from './http-module-options.ts';
import { OriginPolicy } from '../origin-policy.ts';
import { ProblemDetailsMapper } from '../problem-details-mapper.ts';
import { RateLimitGate } from '../rate-limit-gate.ts';
import { RateLimitTierRules } from '../rate-limit-tier-rules.ts';
import { RequestAuthenticator } from '../request-authenticator.ts';
import { ContractOutputInterceptor } from './contract-output.interceptor.ts';
import { EndpointContextInterceptor } from './endpoint-context.interceptor.ts';
import { IdempotencyInterceptor } from './idempotency.interceptor.ts';
import { EventStreamInterceptor } from './event-stream.interceptor.ts';
import { HttpIdempotencyGate } from '../idempotency/http-idempotency-gate.ts';
import type { StoredHttpResponse } from '../idempotency/stored-http-response.ts';
import { EndpointGuard } from './endpoint.guard.ts';
import { HttpEndpointReader } from './http-endpoint.reader.ts';
import { HttpRouteExplorer } from './http-route.explorer.ts';
import { ProblemDetailsFilter } from './problem-details.filter.ts';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';

/** Providers of `HttpModule`: the guard, the interceptors, the filter and the pieces they use. */
export class HttpProviders {
  /**
   * Builds the providers of the HTTP layer.
   * @param options Contract, error catalogs and adapters.
   * @returns The providers.
   */
  static build(options: HttpModuleOptions): Provider[] {
    return [
      {
        provide: ErrorCatalogRegistry,
        useFactory: () => new ErrorCatalogRegistry(options.catalogs ?? []),
      },
      {
        provide: ProblemDetailsMapper,
        useFactory: (registry: ErrorCatalogRegistry, settings: HttpSettings) =>
          new ProblemDetailsMapper(
            registry,
            new ProblemDetailsFactory(settings.PROBLEM_TYPE_BASE_URL),
          ),
        inject: [ErrorCatalogRegistry, HttpConfig.token],
      },
      { provide: ApiVersionPolicy, useFactory: () => new ApiVersionPolicy() },
      {
        provide: RateLimitTierRules,
        useFactory: () => new RateLimitTierRules(),
      },
      {
        provide: HttpIdempotencyGate,
        useFactory: (
          store: IdempotencyStore<StoredHttpResponse>,
          clock: Clock,
        ) => new HttpIdempotencyGate(store, clock),
        inject: [IdempotencyStore, Clock],
      },
      { provide: HttpRouteRegistry, useFactory: () => new HttpRouteRegistry() },
      { provide: JsonBodyReader, useFactory: () => new JsonBodyReader() },
      {
        provide: SignatureVerifier,
        useFactory: (
          replays: ReplayGuard | null,
          clock: Clock,
          ...dependencies: never[]
        ) =>
          HttpProviders.signatureVerifier(
            HttpProviders.sourcesOf(options, dependencies),
            replays ?? null,
            clock,
          ),
        inject: [
          { token: options.replayGuard ?? ReplayGuard, optional: true },
          Clock,
          ...HttpProviders.sourceDependencies(options),
        ],
      },
      {
        provide: OriginPolicy,
        useFactory: (settings: HttpSettings) =>
          new OriginPolicy(settings.WEB_ORIGINS),
        inject: [HttpConfig.token],
      },
      {
        provide: RequestAuthenticator,
        useFactory: (
          verifier: AccessTokenVerifier,
          apiKeys: ApiKeyAuthenticator,
        ) =>
          new RequestAuthenticator(
            verifier,
            apiKeys,
            options.audience ?? TokenAudience.Api,
          ),
        inject: [AccessTokenVerifier, ApiKeyAuthenticator],
      },
      {
        provide: EndpointAuthorizer,
        useFactory: (
          resolver: AccessResolver,
          customers: CustomerAccessResolver,
          evaluator: AccessEvaluator,
          clock: Clock,
        ) => new EndpointAuthorizer(resolver, customers, evaluator, clock),
        inject: [
          AccessResolver,
          CustomerAccessResolver,
          AccessEvaluator,
          Clock,
        ],
      },
      {
        provide: RateLimitGate,
        useFactory: (limiter: RateLimiter, rules: RateLimitTierRules) =>
          new RateLimitGate(limiter, rules),
        inject: [RateLimiter, RateLimitTierRules],
      },
      HttpEndpointReader,
      HttpRouteExplorer,
      { provide: APP_GUARD, useClass: EndpointGuard },
      { provide: APP_INTERCEPTOR, useClass: EndpointContextInterceptor },
      { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
      { provide: APP_INTERCEPTOR, useClass: EventStreamInterceptor },
      { provide: APP_INTERCEPTOR, useClass: ContractOutputInterceptor },
      { provide: APP_FILTER, useClass: ProblemDetailsFilter },
    ];
  }

  /**
   * The webhook senders of the options: the list itself, or what its factory builds from [dependencies].
   * @param options Module options.
   * @param dependencies Values of the factory's `inject` tokens, in order.
   * @returns The senders.
   */
  static sourcesOf(
    options: HttpModuleOptions,
    dependencies: never[],
  ): readonly WebhookSource[] {
    const sources = options.webhookSources ?? [];
    return 'useFactory' in sources
      ? sources.useFactory(...dependencies)
      : sources;
  }

  private static sourceDependencies(
    options: HttpModuleOptions,
  ): InjectionToken[] {
    const sources = options.webhookSources;
    return sources !== undefined && 'inject' in sources
      ? [...sources.inject]
      : [];
  }

  /**
   * Builds the verifier of the service's webhook senders.
   * @param sources The senders.
   * @param replays The service's `ReplayGuard`, or `null` when it provides none.
   * @param clock Source of now.
   * @returns The verifier.
   * @throws Error when the service declares senders without a `ReplayGuard`.
   */
  static signatureVerifier(
    sources: readonly WebhookSource[],
    replays: ReplayGuard | null,
    clock: Clock,
  ): SignatureVerifier {
    if (sources.length > 0 && replays === null) {
      throw new Error(
        'HttpModule webhookSources need a ReplayGuard provider, such as ValkeyReplayGuard',
      );
    }
    return new SignatureVerifier(
      sources,
      replays ?? new InMemoryReplayGuard(clock),
      clock,
    );
  }

  /**
   * What `HttpModule` exports to the modules that import it.
   * @returns The exported tokens.
   */
  static exports(): Array<
    symbol | (abstract new (...args: never[]) => object)
  > {
    return [
      ErrorCatalogRegistry,
      HttpRouteRegistry,
      ApiVersionPolicy,
      RateLimitTierRules,
    ];
  }
}
