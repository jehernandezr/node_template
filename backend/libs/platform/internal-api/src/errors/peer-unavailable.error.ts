import { PlatformErrorCode } from '@contracts/platform';
import { PlatformError } from '@platform/kernel';

/**
 * Another service did not answer an internal call the caller cannot do without. It is retryable and answers
 * 503 `PLATFORM.DEPENDENCY.UNAVAILABLE`.
 */
export class PeerUnavailableError extends PlatformError {
  override readonly code = PlatformErrorCode.DependencyUnavailable;

  /**
   * @param callId Id of the internal RPC that failed.
   * @param outcome Kind of outcome the call got instead of an answer.
   */
  constructor(callId: string, outcome: string) {
    super(`${callId} answered ${outcome}`, {
      retryable: true,
      details: { callId, outcome },
    });
  }
}
