import { PlatformErrorCode } from '@contracts/platform';
import { PlatformError } from '@platform/kernel';

/**
 * The saga no longer waits for a person, or cannot be undone from where it stopped: the console showed a stale status.
 * It answers 409 `PLATFORM.CONFLICT.VERSION_MISMATCH`.
 */
export class SagaNotStoppedError extends PlatformError {
  override readonly code = PlatformErrorCode.ConflictVersionMismatch;

  constructor(sagaId: string) {
    super('The saga does not wait for a person', {
      retryable: false,
      details: { sagaId },
    });
  }
}
