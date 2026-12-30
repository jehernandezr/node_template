import { IdentityErrorCode } from '@contracts/identity';
import { PlatformErrorCode } from '@contracts/platform';
import { PlatformError } from '@platform/kernel';

/**
 * Identity refused to move or close the company. A group that is not a target answers 400
 * `PLATFORM.VALIDATION.INVALID_INPUT`; a company that cannot move, is already moving or cannot close answers 409
 * `PLATFORM.CONFLICT.VERSION_MISMATCH`. The identity code travels in `details.cause`.
 */
export class CompanyActionRefusedError extends PlatformError {
  override readonly code: PlatformErrorCode;

  constructor(tenantId: string, cause: string) {
    super('Identity refused the action on the company', {
      retryable: false,
      details: { tenantId, cause },
    });
    this.code =
      cause === IdentityErrorCode.TenantMoveUnknownTarget
        ? PlatformErrorCode.ValidationInvalidInput
        : PlatformErrorCode.ConflictVersionMismatch;
  }
}
