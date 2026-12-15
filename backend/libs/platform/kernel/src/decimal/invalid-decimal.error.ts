import { DomainError } from '../errors/domain-error.ts';
import { KernelErrorCode } from '../errors/kernel-error-code.enum.ts';

/** Malformed decimal text, a scale out of range or a division by zero. */
export class InvalidDecimalError extends DomainError {
  override readonly code = KernelErrorCode.InvalidDecimal;

  constructor(reason: string) {
    super(`Invalid decimal: ${reason}`);
  }
}
