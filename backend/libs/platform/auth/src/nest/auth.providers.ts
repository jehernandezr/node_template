import type { Abstract, Provider, Type } from '@nestjs/common';
import { BloomFilter, InMemoryAsyncBloomFilter } from '@platform/bloom';
import { ConfigValidationError } from '@platform/config';
import { Clock } from '@platform/kernel';
import { AccessEvaluator } from '../access/access-evaluator.ts';
import { AccessGrantSource } from '../access/access-grant-source.ts';
import { AccessResolver } from '../access/access-resolver.ts';
import { CachedAccessResolver } from '../access/cached-access-resolver.ts';
import { CachedCustomerAccessResolver } from '../access/cached-customer-access-resolver.ts';
import { CustomerAccessResolver } from '../access/customer-access-resolver.ts';
import { CustomerGrantSource } from '../access/customer-grant-source.ts';
import { EmptyCustomerGrantSource } from '../access/empty-customer-grant-source.ts';
import { ApiKeyAuthenticator } from '../api-keys/api-key-authenticator.ts';
import { ApiKeyResolver } from '../api-keys/api-key-resolver.ts';
import { CachedApiKeyAuthenticator } from '../api-keys/cached-api-key-authenticator.ts';
import { RejectingApiKeyResolver } from '../api-keys/rejecting-api-key-resolver.ts';
import { type AuthSettings, AuthConfig } from '../auth.config.ts';
import { HttpJwksFetcher } from '../jwks/http-jwks-fetcher.ts';
import { JwksFetcher } from '../jwks/jwks-fetcher.ts';
import { JwksKeySource } from '../jwks/jwks-key-source.ts';
import { RemoteJwksKeySource } from '../jwks/remote-jwks-key-source.ts';
import { AuthRevocationFeed } from '../state/auth-revocation-feed.ts';
import { AuthStateReader } from '../state/auth-state-reader.ts';
import { CachedAuthStateReader } from '../state/cached-auth-state-reader.ts';
import { RevokedSessionRegistry } from '../state/revoked-session-registry.ts';
import { RevokedSessionsRebuildJob } from '../jobs/revoked-sessions-rebuild-job.ts';
import { AccessTokenVerifier } from '../verifier/access-token-verifier.ts';
import type {
  AuthModuleExtras,
  AuthModuleOptions,
} from './auth-module-options.ts';
import { AuthModuleRules } from './auth-module-rules.ts';
import { AuthStateLifecycle } from './auth-state.lifecycle.ts';
import { AUTH_OPTIONS, AUTH_STATE_SOURCE } from './auth.tokens.ts';

/**
 * Providers of `AuthModule`. All are built with `useFactory` because the library
 * core has no decorators; only `AuthStateLifecycle` is a Nest class.
 */
export class AuthProviders {
  /**
   * Builds the providers of the token verifier and the access resolution with their adapters.
   * @param extras Key source, revocation feed and access grants.
   * @returns The providers.
   * @throws ConfigValidationError if `source`, `feed` or `accessGrants` is missing: the
   *   `forRoot` type marks them optional because the Nest module builder requires it.
   */
  static build(extras: Partial<AuthModuleExtras>): Provider[] {
    const source = AuthProviders.required(extras.source, 'source');
    const feed = AuthProviders.required(extras.feed, 'feed');
    const accessGrants = AuthProviders.required(
      extras.accessGrants,
      'accessGrants',
    );
    return [
      { provide: AUTH_STATE_SOURCE, useExisting: source },
      { provide: AuthRevocationFeed, useExisting: feed },
      { provide: AccessGrantSource, useExisting: accessGrants },
      {
        provide: EmptyCustomerGrantSource,
        useFactory: () => new EmptyCustomerGrantSource(),
      },
      {
        provide: CustomerGrantSource,
        useExisting: extras.customerGrants ?? EmptyCustomerGrantSource,
      },
      {
        provide: RejectingApiKeyResolver,
        useFactory: () => new RejectingApiKeyResolver(),
      },
      {
        provide: ApiKeyResolver,
        useExisting: extras.apiKeyResolver ?? RejectingApiKeyResolver,
      },
      {
        provide: RevokedSessionRegistry,
        useFactory: () =>
          new RevokedSessionRegistry(
            new InMemoryAsyncBloomFilter(
              BloomFilter.create({
                expectedItems: AuthModuleRules.REVOKED_SESSIONS_EXPECTED_ITEMS,
              }),
            ),
          ),
      },
      {
        provide: RevokedSessionsRebuildJob,
        useFactory: (
          source: AuthStateReader,
          registry: RevokedSessionRegistry,
        ) => new RevokedSessionsRebuildJob(source, registry),
        inject: [AUTH_STATE_SOURCE, RevokedSessionRegistry],
      },
      {
        provide: AuthStateReader,
        useFactory: (
          source: AuthStateReader,
          registry: RevokedSessionRegistry,
          clock: Clock,
          options: AuthModuleOptions,
        ) =>
          new CachedAuthStateReader(source, registry, clock, {
            ttlMs: options.cacheTtlMs ?? AuthModuleRules.DEFAULT_CACHE_TTL_MS,
            maxEntries:
              options.cacheMaxEntries ??
              AuthModuleRules.DEFAULT_CACHE_MAX_ENTRIES,
          }),
        inject: [
          AUTH_STATE_SOURCE,
          RevokedSessionRegistry,
          Clock,
          AUTH_OPTIONS,
        ],
      },
      {
        provide: AccessResolver,
        useFactory: (
          state: AuthStateReader,
          source: AccessGrantSource,
          clock: Clock,
          options: AuthModuleOptions,
        ) =>
          new CachedAccessResolver(state, source, clock, {
            ttlMs: options.cacheTtlMs ?? AuthModuleRules.DEFAULT_CACHE_TTL_MS,
            maxEntries:
              options.cacheMaxEntries ??
              AuthModuleRules.DEFAULT_CACHE_MAX_ENTRIES,
          }),
        inject: [AuthStateReader, AccessGrantSource, Clock, AUTH_OPTIONS],
      },
      {
        provide: CustomerAccessResolver,
        useFactory: (
          source: CustomerGrantSource,
          clock: Clock,
          options: AuthModuleOptions,
        ) =>
          new CachedCustomerAccessResolver(source, clock, {
            ttlMs: options.cacheTtlMs ?? AuthModuleRules.DEFAULT_CACHE_TTL_MS,
            maxEntries:
              options.cacheMaxEntries ??
              AuthModuleRules.DEFAULT_CACHE_MAX_ENTRIES,
          }),
        inject: [CustomerGrantSource, Clock, AUTH_OPTIONS],
      },
      {
        provide: ApiKeyAuthenticator,
        useFactory: (
          state: AuthStateReader,
          resolver: ApiKeyResolver,
          clock: Clock,
        ) => new CachedApiKeyAuthenticator(state, resolver, clock),
        inject: [AuthStateReader, ApiKeyResolver, Clock],
      },
      ...AuthProviders.jwks(extras.jwks),
      {
        provide: AccessTokenVerifier,
        useFactory: (
          keys: JwksKeySource,
          state: AuthStateReader,
          access: AccessResolver,
          clock: Clock,
          settings: AuthSettings,
        ) =>
          new AccessTokenVerifier(
            keys,
            state,
            access,
            clock,
            settings.AUTH_ISSUER,
          ),
        inject: [
          JwksKeySource,
          AuthStateReader,
          AccessResolver,
          Clock,
          AuthConfig.token,
        ],
      },
      { provide: AccessEvaluator, useFactory: () => new AccessEvaluator() },
      AuthStateLifecycle,
    ];
  }

  /**
   * What other modules receive.
   * @returns The exported tokens.
   */
  static exports(): Array<symbol | Type<unknown> | Abstract<unknown>> {
    return [
      AuthStateReader,
      AccessResolver,
      CustomerAccessResolver,
      ApiKeyAuthenticator,
      AccessTokenVerifier,
      AccessEvaluator,
      JwksKeySource,
      AUTH_STATE_SOURCE,
    ];
  }

  private static required<T>(value: T | undefined, name: string): T {
    if (value === undefined) {
      throw new ConfigValidationError([
        {
          path: `AuthModule.${name}`,
          code: 'custom',
          message: 'is required',
        },
      ]);
    }
    return value;
  }

  /** Returns the service keys if it passed its own; otherwise, the ones downloaded from `AUTH_JWKS_URL`. */
  private static jwks(custom: AuthModuleExtras['jwks']): Provider[] {
    if (custom !== undefined) {
      return [{ provide: JwksKeySource, useExisting: custom }];
    }
    return [
      {
        provide: JwksFetcher,
        useFactory: (settings: AuthSettings) => {
          if (settings.AUTH_JWKS_URL === undefined) {
            throw new ConfigValidationError([
              {
                path: 'AUTH_JWKS_URL',
                code: 'custom',
                message:
                  'required when the module does not receive its own JwksKeySource',
              },
            ]);
          }
          return new HttpJwksFetcher(settings.AUTH_JWKS_URL);
        },
        inject: [AuthConfig.token],
      },
      {
        provide: JwksKeySource,
        useFactory: (fetcher: JwksFetcher, clock: Clock) =>
          new RemoteJwksKeySource(fetcher, clock),
        inject: [JwksFetcher, Clock],
      },
    ];
  }
}
