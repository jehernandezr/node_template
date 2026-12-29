import type { InjectionToken } from '@nestjs/common';
import type { ErrorCatalogEntry, ServiceContract } from '@contracts/platform';
import type { StaffTokenAudience } from '@platform/auth';
import type { ReplayGuard, WebhookSource } from '@platform/webhooks';

/** Webhook senders built from injected providers, such as the service configuration that holds their secrets. */
export interface WebhookSourcesFactory {
  readonly inject: readonly InjectionToken[];
  readonly useFactory: (...dependencies: never[]) => readonly WebhookSource[];
}

/** Options of `HttpModule.forRoot`. */
export interface HttpModuleOptions {
  /**
   * Service contract. At startup, every contract route must have a handler and every
   * error code a route declares must be in the catalog.
   */
  readonly contract: ServiceContract;
  /**
   * Service error catalogs. Added to `platformErrorCatalog`, `authErrorCatalog` and
   * `rateLimitErrorCatalog`, which the module always registers.
   */
  readonly catalogs?: readonly (readonly ErrorCatalogEntry[])[];
  /** Audience the `aud` claim of an access token must name. Defaults to `TokenAudience.Api`. */
  readonly audience?: StaffTokenAudience;
  /**
   * Overrides what `ContractOutputInterceptor` does with a response that breaks its schema: `true` fails it, `false`
   * skips the check. Without a value, it fails outside `DEPLOY_ENVIRONMENT=prod` and is logged and counted in `prod`.
   */
  readonly validateOutput?: boolean;
  /**
   * Paths outside the contract whose handler reads the body itself as a stream, such as the served file links of
   * `@platform/files`. `JsonBodyPolicyMiddleware` skips them; every other middleware still runs.
   */
  readonly rawBodyPaths?: readonly string[];
  /**
   * Senders of the incoming webhooks this service accepts, one for each `Access.signed(source)` of its contract, or a
   * factory that builds them from injected providers. With any sender, the service provides a `ReplayGuard`.
   */
  readonly webhookSources?: readonly WebhookSource[] | WebhookSourcesFactory;
  /** Token of the `ReplayGuard` the senders use, such as `ValkeyReplayGuard`. Defaults to the `ReplayGuard` port. */
  readonly replayGuard?: InjectionToken<ReplayGuard>;
}
