import { PlatformErrorCode } from '@contracts/platform';
import { PlatformError } from '@platform/kernel';

/** The service an operator names is not one the backoffice reaches. It answers 404 `PLATFORM.RESOURCE.NOT_FOUND`. */
export class UnknownServiceError extends PlatformError {
  override readonly code = PlatformErrorCode.ResourceNotFound;

  constructor(service: string) {
    super('Service not found', { retryable: false, details: { service } });
  }
}
