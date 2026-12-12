import { PlatformErrorCode } from '@contracts/platform';
import { DomainError } from '@platform/kernel';

/** The saga does not exist or someone else requested it; the answer does not tell which. */
export class SagaNotFoundError extends DomainError {
  readonly code = PlatformErrorCode.ResourceNotFound;

  constructor(sagaId: string) {
    super(`Saga ${sagaId} not found`, { sagaId });
  }
}
