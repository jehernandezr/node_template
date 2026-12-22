import { FailureKind, PlatformError } from '@platform/kernel';
import { KeysErrorCode } from './keys-error-code.enum.ts';

/** Error of `@platform/keys`. Neither failure is fixed by retrying. */
export class KeysError extends PlatformError {
  override readonly code: KeysErrorCode;

  private constructor(code: KeysErrorCode, message: string, cause?: unknown) {
    super(message, { failureKind: FailureKind.Permanent, cause });
    this.code = code;
  }

  /**
   * A sealed value that cannot be opened: malformed, altered, or sealed under another context.
   * @param cause Error of the cipher or of the key service, if any.
   * @returns The error.
   */
  static unreadableSealedValue(cause?: unknown): KeysError {
    return new KeysError(
      KeysErrorCode.UnreadableSealedValue,
      'the sealed value cannot be opened',
      cause,
    );
  }

  /**
   * The key service answered a signature that is not a P-256 DER signature.
   * @returns The error.
   */
  static malformedSignature(): KeysError {
    return new KeysError(
      KeysErrorCode.MalformedSignature,
      'the signature is not P-256 DER',
    );
  }
}
