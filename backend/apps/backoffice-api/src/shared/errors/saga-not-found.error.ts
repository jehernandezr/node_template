import { PlatformErrorCode } from '@contracts/platform';
import { PlatformError } from '@platform/kernel';

/** The saga an operator reads does not exist in the region. It answers 404 `PLATFORM.RESOURCE.NOT_FOUND`. */
export class SagaNotFoundError extends PlatformError {
  override readonly code = PlatformErrorCode.ResourceNotFound;

  constructor(sagaId: string) {
    super('Saga not found', { retryable: false, details: { sagaId } });
  }
}
