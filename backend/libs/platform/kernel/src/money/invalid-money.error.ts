import { DomainError } from '../errors/domain-error.ts';
import { KernelErrorCode } from '../errors/kernel-error-code.enum.ts';

/** Amount out of range, invalid currency or a mix of different currencies. */
export class InvalidMoneyError extends DomainError {
  override readonly code = KernelErrorCode.InvalidMoney;

  constructor(reason: string) {
    super(`Invalid money: ${reason}`);
  }
}
