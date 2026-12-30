import { PlatformError, FailureKind } from '@platform/kernel';
import { PersistenceErrorCode } from './persistence-error-code.enum.ts';
import { PostgresFailureClassifier } from './postgres-failure-classifier.ts';

/** Options of a {@link PersistenceError}. */
export interface PersistenceErrorOptions {
  /** Diagnostic data. Never row values or statement parameters. */
  readonly details?: Readonly<Record<string, unknown>>;
  readonly cause?: unknown;
  /** Failure class. Only `QueryFailed` takes it from here; the rest set it by code. */
  readonly failureKind?: FailureKind;
}

/**
 * Persistence layer error. `failureKind` and `retryable` come from the code,
 * except in `QueryFailed`, where they come from the cause (SQLSTATE or network code).
 */
export class PersistenceError extends PlatformError {
  private static readonly FAILURE_KIND: Readonly<
    Record<
      Exclude<PersistenceErrorCode, PersistenceErrorCode.QueryFailed>,
      FailureKind
    >
  > = {
    [PersistenceErrorCode.InvalidConfig]: FailureKind.ProtocolViolation,
    [PersistenceErrorCode.TransactionRequired]: FailureKind.ProtocolViolation,
    [PersistenceErrorCode.TenantRequired]: FailureKind.ProtocolViolation,
    [PersistenceErrorCode.UserRequired]: FailureKind.ProtocolViolation,
    [PersistenceErrorCode.TenantMismatch]: FailureKind.ProtocolViolation,
    [PersistenceErrorCode.CorruptRow]: FailureKind.Permanent,
    [PersistenceErrorCode.Contention]: FailureKind.Transient,
    [PersistenceErrorCode.ShuttingDown]: FailureKind.Transient,
    [PersistenceErrorCode.ShardsUnavailable]: FailureKind.Transient,
  };

  override readonly code: PersistenceErrorCode;
  readonly failureKind: FailureKind;

  constructor(
    code: PersistenceErrorCode,
    message: string,
    options: PersistenceErrorOptions = {},
  ) {
    const failureKind =
      code === PersistenceErrorCode.QueryFailed
        ? (options.failureKind ??
          PostgresFailureClassifier.classify(options.cause))
        : PersistenceError.FAILURE_KIND[code];
    super(message, {
      retryable: failureKind === FailureKind.Transient,
      details: options.details,
      cause: options.cause,
    });
    this.code = code;
    this.failureKind = failureKind;
  }

  /**
   * Configuration error, with the option that failed and what was expected.
   * @param option Option that failed.
   * @param expectation What was expected.
   * @returns The error.
   */
  static invalidConfiguration(
    option: string,
    expectation: string,
  ): PersistenceError {
    return new PersistenceError(
      PersistenceErrorCode.InvalidConfig,
      `${option} must be ${expectation}`,
      { details: { option } },
    );
  }
}
