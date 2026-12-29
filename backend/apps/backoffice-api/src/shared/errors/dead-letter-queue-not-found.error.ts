import { PlatformErrorCode } from '@contracts/platform';
import { PlatformError } from '@platform/kernel';

/** The dead-letter queue an operator reads or redrives does not exist. It answers 404 `PLATFORM.RESOURCE.NOT_FOUND`. */
export class DeadLetterQueueNotFoundError extends PlatformError {
  override readonly code = PlatformErrorCode.ResourceNotFound;

  constructor(queue: string) {
    super('Dead-letter queue not found', {
      retryable: false,
      details: { queue },
    });
  }
}
