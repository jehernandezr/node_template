import { DomainError } from '@platform/kernel';
import { AgreementsErrorCode } from '@contracts/agreements';

/** An agreements rule that is not met. The HTTP status and the audience come from the contract catalog. */
export class AgreementsError extends DomainError {
  constructor(
    readonly code: AgreementsErrorCode,
    message: string = code,
  ) {
    super(message);
  }
}
