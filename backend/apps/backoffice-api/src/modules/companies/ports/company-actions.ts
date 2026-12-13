import type { CompanyStatus } from '@contracts/backoffice-api';
import type {
  SagaIntervention,
  SagaInterventionResult,
} from '@contracts/sagas';

/** What an operator asks to do to a company, who asks and why. */
export interface CompanyAction {
  readonly tenantId: string;
  readonly operatorId: string;
  readonly reason: string;
}

/** What an operator decides for a stopped saga of a company, who decides and why. */
export interface SagaAction extends CompanyAction {
  readonly sagaId: string;
  readonly intervention: SagaIntervention;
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

  /**
   * Retries, compensates or resolves a stopped saga of the company in the sagas service.
   * @param action Company, saga, decision, operator and reason.
   * @returns The saga's status afterwards.
   * @throws CompanyNotFoundError if the saga does not exist in the company.
   * @throws SagaNotStoppedError if the saga no longer waits for a person or cannot be undone from where it stopped.
   * @throws PeerUnavailableError if the sagas service does not answer.
   */
  abstract interveneSaga(action: SagaAction): Promise<SagaInterventionResult>;
}
