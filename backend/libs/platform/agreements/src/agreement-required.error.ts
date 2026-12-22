import { AgreementsErrorCode } from '@contracts/agreements';
import { ProblemDetailKey } from '@contracts/platform';
import { DomainError } from '@platform/kernel';

/**
 * A blocking agreement the route needs is not accepted. Responds 403 with the keys of those agreements in
 * `details.agreements`, so the client reads `GET /v1/agreements/pending` and shows them.
 */
export class AgreementRequiredError extends DomainError {
  readonly code = AgreementsErrorCode.AcceptanceRequired;

  constructor(keys: readonly string[]) {
    super('A blocking agreement is not accepted', {
      [ProblemDetailKey.Agreements]: keys.join(','),
    });
  }
}
