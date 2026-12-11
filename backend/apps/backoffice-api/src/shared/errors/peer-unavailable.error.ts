import { PlatformErrorCode } from '@contracts/platform';
import { PlatformError } from '@platform/kernel';

/**
 * A service did not answer a read the page cannot do without, such as identity for the company list. It is
 * retryable and answers 503 `PLATFORM.DEPENDENCY.UNAVAILABLE`.
 */
export class PeerUnavailableError extends PlatformError {
  override readonly code = PlatformErrorCode.DependencyUnavailable;

  constructor(callId: string, outcome: string) {
    super(`${callId} answered ${outcome}`, {
      retryable: true,
      details: { callId, outcome },
    });
  }
}
