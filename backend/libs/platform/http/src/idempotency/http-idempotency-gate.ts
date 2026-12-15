import {
  ClaimState,
  type Clock,
  type IdempotencyStore,
} from '@platform/kernel';
import { CanonicalJson, Deadline } from '@platform/primitives';
import { HttpProblemError } from '../http-problem.error.ts';
import type { HttpRequestView } from '../http-request-view.ts';
import {
  HttpIdempotencyDecisionKind,
  type HttpIdempotencyClaim,
  type HttpIdempotencyDecision,
} from './http-idempotency-decision.ts';
import type { StoredHttpResponse } from './stored-http-response.ts';

/** Who makes the request and on which route: the scope of an `Idempotency-Key`. */
export interface HttpIdempotencyScope {
  readonly routeId: string;
  readonly actorId: string;
  readonly tenantId?: string;
}

/**
 * Claim, replay, complete and release of the `Idempotency-Key` of a public HTTP request on top of the kernel's
 * `IdempotencyStore`. A key is scoped to the route, the tenant and the actor, so two clients never share one. The
 * fingerprint covers the path parameters, the query and the body: the same key with another request is rejected.
 */
export class HttpIdempotencyGate {
  /** Longest key accepted, as in the IETF `Idempotency-Key` draft's usual limit. */
  static readonly MAX_KEY_LENGTH = 255;
  /** Lease when the route declares no `timeoutMs`. */
  static readonly DEFAULT_LEASE_MS = 30_000;

  private static readonly VISIBLE_ASCII = /^[\x21-\x7e]+$/;

  constructor(
    private readonly store: IdempotencyStore<StoredHttpResponse>,
    private readonly clock: Clock,
  ) {}

  /**
   * Reads and validates the header value.
   * @param raw Header value as Node delivers it.
   * @returns The key, or `null` if the header is absent.
   * @throws HttpProblemError `PLATFORM.HTTP.IDEMPOTENCY_KEY_INVALID` if it is repeated, empty, too long or not
   * visible ASCII.
   */
  static keyOf(raw: string | string[] | undefined): string | null {
    if (raw === undefined) {
      return null;
    }
    if (
      typeof raw !== 'string' ||
      raw.length > HttpIdempotencyGate.MAX_KEY_LENGTH ||
      !HttpIdempotencyGate.VISIBLE_ASCII.test(raw)
    ) {
      throw HttpProblemError.idempotencyKeyInvalid();
    }
    return raw;
  }

  /**
   * Claims the key for this request.
   * @param scope Route, tenant and actor.
   * @param key Value of the header.
   * @param request Request whose parameters, query and body make the fingerprint.
   * @param leaseMs How long the attempt owns the key; the route's time cap when it has one.
   * @returns `Proceed` with the claim, or `Replay` with the stored response.
   * @throws HttpProblemError `PLATFORM.HTTP.IDEMPOTENCY_KEY_REUSE` if the key was used with another request,
   * `PLATFORM.HTTP.IDEMPOTENCY_IN_PROGRESS` if another attempt with the key is still running.
   */
  async claim(
    scope: HttpIdempotencyScope,
    key: string,
    request: HttpRequestView,
    leaseMs: number = HttpIdempotencyGate.DEFAULT_LEASE_MS,
  ): Promise<HttpIdempotencyDecision> {
    const storeKey = HttpIdempotencyGate.storeKey(scope, key);
    const fingerprint = HttpIdempotencyGate.fingerprint(request);
    const claim = await this.store.claim(storeKey, {
      fingerprint,
      deadline: Deadline.after(leaseMs, this.clock),
      ...(scope.tenantId !== undefined && { tenantId: scope.tenantId }),
    });
    if (claim.fingerprint !== fingerprint) {
      if (claim.state === ClaimState.Acquired) {
        await this.release({ key: storeKey, claimToken: claim.claimToken });
      }
      throw HttpProblemError.idempotencyKeyReuse();
    }
    switch (claim.state) {
      case ClaimState.Completed:
        return {
          kind: HttpIdempotencyDecisionKind.Replay,
          response: claim.result,
        };
      case ClaimState.InProgress:
        throw HttpProblemError.idempotencyInProgress(
          Math.max(
            1,
            Math.ceil((claim.leaseUntil - this.clock.now().getTime()) / 1000),
          ),
        );
      case ClaimState.Acquired:
        return {
          kind: HttpIdempotencyDecisionKind.Proceed,
          claim: { key: storeKey, claimToken: claim.claimToken },
        };
    }
  }

  /**
   * Stores the successful response with the claim token.
   * @param claim Claim of the attempt.
   * @param response Response to replay to later retries.
   */
  complete(
    claim: HttpIdempotencyClaim,
    response: StoredHttpResponse,
  ): Promise<void> {
    return this.store.complete(claim.key, claim.claimToken, response);
  }

  /**
   * Frees the key after a failed attempt so a retry can run. Best effort: if it fails, the lease expires on its own.
   * @param claim Claim of the attempt.
   */
  async release(claim: HttpIdempotencyClaim): Promise<void> {
    try {
      await this.store.release(claim.key, claim.claimToken);
    } catch {}
  }

  private static storeKey(scope: HttpIdempotencyScope, key: string): string {
    return `http:${scope.routeId}:${scope.tenantId ?? '-'}:${scope.actorId}:${key}`;
  }

  private static fingerprint(request: HttpRequestView): string {
    return CanonicalJson.digest({
      params: request.params,
      query: request.query,
      body: request.body ?? null,
    });
  }
}
