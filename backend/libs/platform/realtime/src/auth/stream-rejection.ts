import { PlatformErrorCode } from '@contracts/platform';
import { AuthenticationError } from '@platform/auth';

/** HTTP status a refused stream answers with. */
export enum StreamRejectionStatus {
  Invalid = 400,
  Unauthenticated = 401,
  Forbidden = 403,
  Unavailable = 503,
}

/**
 * Why a stream was refused, as the transports report it. A credential that is not valid answers 401, so the client
 * signs in again; a revocation state that cannot be checked, or an instance with no room for another connection,
 * answers 503, so the client keeps its session and reconnects later.
 */
export class StreamRejection {
  /** Seconds a client waits before opening the stream again after a 503. */
  static readonly RETRY_AFTER_SECONDS = 5;

  private constructor(
    readonly status: StreamRejectionStatus,
    readonly code: string,
    readonly title: string,
  ) {}

  /**
   * The rejection of an authentication failure.
   * @param error What the authenticator threw.
   * @returns The rejection, or `null` when the error is not an authentication failure.
   */
  static of(error: unknown): StreamRejection | null {
    if (!(error instanceof AuthenticationError)) {
      return null;
    }
    return error.retryable
      ? new StreamRejection(
          StreamRejectionStatus.Unavailable,
          error.code,
          'Service Unavailable',
        )
      : new StreamRejection(
          StreamRejectionStatus.Unauthenticated,
          error.code,
          'Unauthenticated',
        );
  }

  /**
   * The rejection of a stream the instance has no room for: the client keeps its session and reconnects later,
   * probably to another instance.
   * @returns A 503 rejection with `PLATFORM.RESILIENCE.OVERLOADED`.
   */
  static overloaded(): StreamRejection {
    return new StreamRejection(
      StreamRejectionStatus.Unavailable,
      PlatformErrorCode.ResilienceOverloaded,
      'Service Unavailable',
    );
  }

  /**
   * The rejection of a topic list that is malformed or too long: the client fixes its request.
   * @returns A 400 rejection with `PLATFORM.VALIDATION.INVALID_FORMAT`.
   */
  static invalidTopics(): StreamRejection {
    return new StreamRejection(
      StreamRejectionStatus.Invalid,
      PlatformErrorCode.ValidationInvalidFormat,
      'Bad Request',
    );
  }

  /**
   * The rejection of a topic the principal may not follow.
   * @returns A 403 rejection with `PLATFORM.AUTH.FORBIDDEN`.
   */
  static topicForbidden(): StreamRejection {
    return new StreamRejection(
      StreamRejectionStatus.Forbidden,
      PlatformErrorCode.AuthForbidden,
      'Forbidden',
    );
  }

  /**
   * Whether the client should keep its session and retry later.
   * @returns True for a 503.
   */
  get retryable(): boolean {
    return this.status === StreamRejectionStatus.Unavailable;
  }

  /**
   * The problem body of the rejection.
   * @returns Title, status and code.
   */
  problem(): { title: string; status: number; code: string } {
    return { title: this.title, status: this.status, code: this.code };
  }
}
