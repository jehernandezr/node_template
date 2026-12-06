import { FailureKind } from '@platform/kernel';
import { BloomError } from './bloom-error.ts';
import { BloomErrorCode } from './bloom-error-code.enum.ts';

/** Two filters with different parameters are combined. */
export class IncompatibleFiltersError extends BloomError {
  constructor(message: string) {
    super(
      BloomErrorCode.IncompatibleFilters,
      message,
      FailureKind.ProtocolViolation,
    );
  }
}
