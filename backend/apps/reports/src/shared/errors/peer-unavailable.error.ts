import { PlatformErrorCode } from '@contracts/platform';
import { PlatformError } from '@platform/kernel';

/** Another service did not answer a query reports needs. It is retryable. */
export class PeerUnavailableError extends PlatformError {
  readonly code = PlatformErrorCode.InternalUnexpected;

  constructor(callId: string, outcome: string) {
    super(`${callId} answered ${outcome}`, { retryable: true });
  }
}
