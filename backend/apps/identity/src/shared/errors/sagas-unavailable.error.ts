import { PlatformErrorCode } from '@contracts/platform';
import { PlatformError } from '@platform/kernel';

/** The sagas service did not answer a status read. It is retryable and answers 503 `PLATFORM.DEPENDENCY.UNAVAILABLE`. */
export class SagasUnavailableError extends PlatformError {
  readonly code = PlatformErrorCode.DependencyUnavailable;

  constructor(callId: string, outcome: string) {
    super(`${callId} answered ${outcome}`, {
      retryable: true,
      details: { callId, outcome },
    });
  }
}
