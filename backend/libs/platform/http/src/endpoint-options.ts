import type { AuthMethod } from './auth-method.enum.ts';
import type { IdempotencyKeyPolicy } from './idempotency-key-policy.enum.ts';
import type { RateLimitTier } from './rate-limit-tier.enum.ts';
import type { SessionCookieMode } from './session-cookie-mode.enum.ts';

/** Options of `@Endpoint`. Everything else (method, path, schemas, access) comes from the contract. */
export interface EndpointOptions {
  /**
   * How the route is authenticated. Defaults to `[AuthMethod.Jwt]` if the contract route is
   * authenticated. Declaring it on a public route is a startup error.
   */
  readonly auth?: readonly AuthMethod[];
  /** Defaults to `RateLimitTier.Auth` on public routes and `RateLimitTier.Standard` on the others. */
  readonly rateLimit?: RateLimitTier;
  /** Maximum handler time. Without a value there is no route-specific cap. */
  readonly timeoutMs?: number;
  /** Defaults to `SessionCookieMode.None`. */
  readonly sessionCookie?: SessionCookieMode;
  /** API versions the route accepts. Without a value, all supported ones. */
  readonly versions?: readonly string[];
  /**
   * Reads `Idempotency-Key`: the first successful response is stored and replayed to retries with the same key.
   * Only on authenticated routes that change data and do not issue a session cookie; anything else is a startup
   * error.
   */
  readonly idempotencyKey?: IdempotencyKeyPolicy;
}

/** Options of `@Resource`. */
export interface ResourceOptions {
  /** Requires the actor to have an active tenant on all the controller's routes. */
  readonly tenantScoped?: boolean;
}
