import { PlatformErrorCode } from '@contracts/platform';
import { PlatformError } from '@platform/kernel';

/** The company an operator acts on does not exist in the region. It answers 404 `PLATFORM.RESOURCE.NOT_FOUND`. */
export class CompanyNotFoundError extends PlatformError {
  override readonly code = PlatformErrorCode.ResourceNotFound;

  constructor(tenantId: string) {
    super('Company not found', { retryable: false, details: { tenantId } });
  }
}
