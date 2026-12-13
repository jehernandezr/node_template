import type { SagasErrorCode } from '@contracts/sagas';
import { DomainError } from '@platform/kernel';

/** A business error of the sagas service, with a `SAGAS.*` code of its contract. */
export class SagasError extends DomainError {
  readonly code: SagasErrorCode;

  constructor(code: SagasErrorCode, sagaId: string) {
    super(`${code}: saga ${sagaId}`, { sagaId });
    this.code = code;
  }
}
