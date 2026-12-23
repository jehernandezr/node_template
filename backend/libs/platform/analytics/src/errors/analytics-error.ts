import { FailureKind, PlatformError } from '@platform/kernel';
import { AnalyticsErrorCode } from './analytics-error-code.enum.ts';

/** Error of `@platform/analytics`. A failed query and an unavailable store are worth retrying. */
export class AnalyticsError extends PlatformError {
  override readonly code: AnalyticsErrorCode;

  private constructor(
    code: AnalyticsErrorCode,
    message: string,
    failureKind: FailureKind = FailureKind.Permanent,
  ) {
    super(message, {
      failureKind,
      retryable: failureKind !== FailureKind.Permanent,
    });
    this.code = code;
  }

  /**
   * An event breaks a rule of the store.
   * @param name Name of the event.
   * @param reason The rule.
   * @returns The error.
   */
  static invalidEvent(name: string, reason: string): AnalyticsError {
    return new AnalyticsError(
      AnalyticsErrorCode.InvalidEvent,
      `event ${name}: ${reason}`,
    );
  }

  /**
   * A query breaks a rule.
   * @param reason The rule.
   * @returns The error.
   */
  static invalidQuery(reason: string): AnalyticsError {
    return new AnalyticsError(
      AnalyticsErrorCode.InvalidQuery,
      `analytics query: ${reason}`,
    );
  }

  /**
   * The store failed or stopped a query.
   * @param reason What the store said.
   * @returns The error.
   */
  static queryFailed(reason: string): AnalyticsError {
    return new AnalyticsError(
      AnalyticsErrorCode.QueryFailed,
      `analytics query failed: ${reason}`,
      FailureKind.Transient,
    );
  }

  /**
   * The store refused or did not answer a batch.
   * @param reason Why.
   * @returns The error.
   */
  static storeUnavailable(reason: string): AnalyticsError {
    return new AnalyticsError(
      AnalyticsErrorCode.StoreUnavailable,
      `event store unavailable: ${reason}`,
      FailureKind.Transient,
    );
  }
}
