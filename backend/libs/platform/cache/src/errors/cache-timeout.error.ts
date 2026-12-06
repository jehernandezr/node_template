import { FailureKind } from '@platform/kernel';
import { CacheError } from './cache-error.ts';
import { CacheErrorCode } from './cache-error-code.enum.ts';

/** A cache call exceeded its maximum time. */
export class CacheTimeoutError extends CacheError {
  override readonly code = CacheErrorCode.Timeout;

  constructor(timeoutMs: number) {
    super(`Cache operation exceeded ${timeoutMs} ms`, {
      failureKind: FailureKind.Timeout,
      retryable: true,
      details: { timeoutMs },
    });
  }
}
