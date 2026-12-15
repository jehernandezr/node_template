import type { StoredHttpResponse } from './stored-http-response.ts';

/** What `HttpIdempotencyGate.claim` tells the pipeline to do. */
export enum HttpIdempotencyDecisionKind {
  /** The key is new or its previous attempt was abandoned: run the handler. */
  Proceed = 'proceed',
  /** The key already finished with the same request: send the stored response. */
  Replay = 'replay',
}

/** The handler runs with this claim and completes or releases it. */
export interface HttpIdempotencyClaim {
  readonly key: string;
  readonly claimToken: string;
}

export interface ProceedDecision {
  readonly kind: HttpIdempotencyDecisionKind.Proceed;
  readonly claim: HttpIdempotencyClaim;
}

export interface ReplayDecision {
  readonly kind: HttpIdempotencyDecisionKind.Replay;
  readonly response: StoredHttpResponse;
}

/** Result of `HttpIdempotencyGate.claim`. */
export type HttpIdempotencyDecision = ProceedDecision | ReplayDecision;
