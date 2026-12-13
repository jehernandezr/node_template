import { IdentityErrorCode } from '@contracts/identity';
import { PlatformErrorCode } from '@contracts/platform';
import { PlatformError } from '@platform/kernel';

/**
 * Identity refused to move the company. A group that is not a target answers 400 `PLATFORM.VALIDATION.INVALID_INPUT`;
 * a company that cannot move or is already moving answers 409 `PLATFORM.CONFLICT.VERSION_MISMATCH`. The identity code
 * travels in `details.cause`.
 */
export class CompanyMoveRefusedError extends PlatformError {
  override readonly code: PlatformErrorCode;

  constructor(tenantId: string, cause: string) {
    super('The company cannot move to that shard group', {
      retryable: false,
      details: { tenantId, cause },
    });
    this.code =
      cause === IdentityErrorCode.TenantMoveUnknownTarget
        ? PlatformErrorCode.ValidationInvalidInput
        : PlatformErrorCode.ConflictVersionMismatch;
  }
}
