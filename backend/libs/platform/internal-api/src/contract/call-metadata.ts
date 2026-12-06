import {
  Compensation,
  PlatformErrorCode,
  type CallRetryPolicy,
} from '@contracts/platform';
import { BackoffStrategy, RetryPolicy } from '@platform/primitives';

/** Fields an `CallMetadata` is built from, taken from the `defineCall` descriptor. */
export interface CallMetadataInit {
  readonly id: string;
  readonly idempotent: boolean;
  readonly mutating: boolean;
  readonly errors: readonly string[];
  /** Id of the call that reverts this one, or `Compensation.None`. */
  readonly compensatedBy?: string | Compensation;
  /** Required and non-empty when `compensatedBy` is `Compensation.None`. */
  readonly compensationReason?: string;
  readonly retry?: CallRetryPolicy;
  readonly timeoutMs?: number;
}

/**
 * Immutable metadata of a call. It gathers the effective retry,
 * timeout and compensation values so that neither the client, the registry nor
 * the sagas recompute them each on their own.
 */
export class CallMetadata {
  /** Retries of an idempotent call that does not declare its own. */
  static readonly DEFAULT_RETRY_POLICY = new RetryPolicy(
    3,
    100,
    2000,
    BackoffStrategy.EqualJitter,
  );

  /** Time of each attempt when the call does not declare `timeoutMs`. */
  static readonly DEFAULT_TIMEOUT_MS = 5000;

  /**
   * Business code allowed in every call without declaring it. The client and
   * the router respond with it to an input that breaks the contract.
   */
  static readonly INVALID_INPUT_CODE = PlatformErrorCode.ValidationInvalidInput;

  readonly id: string;
  readonly idempotent: boolean;
  readonly mutating: boolean;
  readonly errors: readonly string[];
  readonly compensatedBy?: string | Compensation;
  readonly compensationReason?: string;
  readonly retry?: CallRetryPolicy;
  readonly timeoutMs?: number;

  constructor(init: CallMetadataInit) {
    this.id = init.id;
    this.idempotent = init.idempotent;
    this.mutating = init.mutating;
    this.errors = Object.freeze([...init.errors]);
    if (init.compensatedBy !== undefined) {
      this.compensatedBy = init.compensatedBy;
    }
    if (init.compensationReason !== undefined) {
      this.compensationReason = init.compensationReason;
    }
    if (init.retry !== undefined) {
      this.retry = init.retry;
    }
    if (init.timeoutMs !== undefined) {
      this.timeoutMs = init.timeoutMs;
    }
    Object.freeze(this);
  }

  /**
   * Returns the service that owns a call: the first segment of its id (`service.entity.call.vN`).
   * @param callId Call id.
   * @returns The service name.
   */
  static serviceOf(callId: string): string {
    return callId.split('.')[0];
  }

  /**
   * Service that owns this call.
   * @returns The service name.
   */
  service(): string {
    return CallMetadata.serviceOf(this.id);
  }

  /**
   * Effective retries: what the call declares on top of the defaults.
   * @returns The retry policy.
   */
  retryPolicy(): RetryPolicy {
    const base = CallMetadata.DEFAULT_RETRY_POLICY;
    return new RetryPolicy(
      this.retry?.maxAttempts ?? base.maxAttempts,
      this.retry?.baseMs ?? base.baseMs,
      this.retry?.maxMs ?? base.maxMs,
      base.strategy,
    );
  }

  /**
   * Time of each attempt.
   * @returns The timeout in milliseconds.
   */
  attemptTimeoutMs(): number {
    return this.timeoutMs ?? CallMetadata.DEFAULT_TIMEOUT_MS;
  }

  /**
   * Attempts the client can make. A non-idempotent call has exactly one.
   * @returns The number of attempts.
   */
  attempts(): number {
    return this.idempotent ? Math.max(1, this.retryPolicy().maxAttempts) : 1;
  }

  /**
   * Default budget of a full call: all attempts plus the
   * longest wait between them. Used when the caller does not pass a `Deadline`.
   * @returns The budget in milliseconds.
   */
  callBudgetMs(): number {
    const attempts = this.attempts();
    return (
      attempts * this.attemptTimeoutMs() +
      (attempts - 1) * this.retryPolicy().maxMs
    );
  }

  /**
   * Id of the call that reverts this one, or `null` if it has none: a
   * read-only call or one declared with `Compensation.None`.
   * @returns The compensation id, or `null`.
   */
  compensation(): string | null {
    if (!this.mutating || this.compensatedBy === undefined) {
      return null;
    }
    return this.compensatedBy === Compensation.None ? null : this.compensatedBy;
  }

  /**
   * Business codes a handler or a transport can return for this call.
   * @returns The codes.
   */
  allowedErrorCodes(): ReadonlySet<string> {
    return new Set([...this.errors, CallMetadata.INVALID_INPUT_CODE]);
  }
}
