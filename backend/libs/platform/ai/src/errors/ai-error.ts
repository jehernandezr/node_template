import { FailureKind, PlatformError } from '@platform/kernel';
import { AiErrorCode } from './ai-error-code.enum.ts';

/** Error of `@platform/ai`. Only an unavailable provider is worth retrying. */
export class AiError extends PlatformError {
  override readonly code: AiErrorCode;

  private constructor(
    code: AiErrorCode,
    message: string,
    failureKind: FailureKind = FailureKind.Permanent,
    readonly retryAfterMs: number | null = null,
  ) {
    super(message, {
      failureKind,
      retryable: failureKind !== FailureKind.Permanent,
    });
    this.code = code;
  }

  /**
   * The provider timed out, limited the rate or failed on its side.
   * @param reason Status or failure.
   * @returns A transient error.
   */
  static providerUnavailable(reason: string): AiError {
    return new AiError(
      AiErrorCode.ProviderUnavailable,
      `model provider unavailable: ${reason}`,
      FailureKind.Transient,
    );
  }

  /**
   * The provider refused the request as malformed or unauthorized.
   * @param reason Status and message of the provider.
   * @returns A permanent error.
   */
  static requestRejected(reason: string): AiError {
    return new AiError(
      AiErrorCode.RequestRejected,
      `model request rejected: ${reason}`,
    );
  }

  /**
   * The model declined for safety reasons.
   * @param category Category the provider gave, or `unknown`.
   * @returns A permanent error.
   */
  static refused(category: string): AiError {
    return new AiError(
      AiErrorCode.Refused,
      `model declined the request (${category})`,
    );
  }

  /**
   * The answer is not JSON or breaks the output schema.
   * @param promptId Prompt whose answer failed.
   * @param reason What did not match.
   * @returns A permanent error.
   */
  static invalidOutput(promptId: string, reason: string): AiError {
    return new AiError(
      AiErrorCode.InvalidOutput,
      `answer of prompt ${promptId} does not match its schema: ${reason}`,
    );
  }

  /**
   * A tool loop used up its turns.
   * @param turns The limit.
   * @returns A permanent error.
   */
  static turnLimit(turns: number): AiError {
    return new AiError(
      AiErrorCode.TurnLimit,
      `tool loop stopped after ${turns} turns without a final answer`,
    );
  }

  /**
   * The user has no tokens left in their daily allowance.
   * @param retryAfterMs Wait until a call fits again.
   * @returns A permanent error that carries the wait.
   */
  static userLimitReached(retryAfterMs: number): AiError {
    return new AiError(
      AiErrorCode.UserLimitReached,
      `user token allowance spent; retry in ${retryAfterMs} ms`,
      FailureKind.Permanent,
      retryAfterMs,
    );
  }
}
