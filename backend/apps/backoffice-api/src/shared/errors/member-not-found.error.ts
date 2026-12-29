import { PlatformErrorCode } from '@contracts/platform';
import { PlatformError } from '@platform/kernel';

/** The member an operator acts on does not exist. It answers 404 `PLATFORM.RESOURCE.NOT_FOUND`. */
export class MemberNotFoundError extends PlatformError {
  override readonly code = PlatformErrorCode.ResourceNotFound;

  constructor(userId: string) {
    super('Member not found', { retryable: false, details: { userId } });
  }
}
