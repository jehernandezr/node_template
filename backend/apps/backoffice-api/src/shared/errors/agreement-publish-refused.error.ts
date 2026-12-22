import { PlatformErrorCode } from '@contracts/platform';
import { PlatformError } from '@platform/kernel';

/**
 * Agreements refused a version: its key names an agreement of another kind, or it takes effect before the latest. It
 * answers 409 `PLATFORM.CONFLICT.VERSION_MISMATCH` with the agreements code in `details.cause`.
 */
export class AgreementPublishRefusedError extends PlatformError {
  override readonly code = PlatformErrorCode.ConflictVersionMismatch;

  constructor(key: string, cause: string) {
    super('The agreement version cannot be published', {
      retryable: false,
      details: { key, cause },
    });
  }
}
