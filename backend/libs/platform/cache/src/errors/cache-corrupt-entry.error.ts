import { FailureKind } from '@platform/kernel';
import { CacheError } from './cache-error.ts';
import { CacheErrorCode } from './cache-error-code.enum.ts';

/** A stored entry does not have the expected shape. */
export class CacheCorruptEntryError extends CacheError {
  override readonly code = CacheErrorCode.CorruptEntry;

  constructor(reason: string) {
    super(`Cached entry is corrupt: ${reason}`, {
      failureKind: FailureKind.ProtocolViolation,
      retryable: false,
      details: { reason },
    });
  }
}
