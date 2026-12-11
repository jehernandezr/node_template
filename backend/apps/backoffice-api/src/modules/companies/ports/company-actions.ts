import type { CompanyStatus } from '@contracts/backoffice-api';

/** What an operator asks to do to a company, who asks and why. */
export interface CompanyAction {
  readonly tenantId: string;
  readonly operatorId: string;
  readonly reason: string;
}

/** Changes a company through the service that owns it, with the operator as actor. */
export abstract class CompanyActions {
  /**
   * Suspends the company in the service that owns it, which rejects its tokens.
   * @param action Company, operator and reason.
   * @returns Its status afterwards.
   * @throws CompanyNotFoundError if the company does not exist.
   * @throws PeerUnavailableError if the owner service does not answer.
   */
  abstract suspend(action: CompanyAction): Promise<CompanyStatus>;

  /**
   * Reactivates the suspended company in the service that owns it.
   * @param action Company, operator and reason.
   * @returns Its status afterwards.
   * @throws CompanyNotFoundError if the company does not exist.
   * @throws PeerUnavailableError if the owner service does not answer.
   */
  abstract reactivate(action: CompanyAction): Promise<CompanyStatus>;
}
