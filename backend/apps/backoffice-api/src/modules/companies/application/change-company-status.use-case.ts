import { Injectable } from '@nestjs/common';
import type { CompanyStatus } from '@contracts/backoffice-api';
import type { SagaInterventionResult } from '@contracts/sagas';
import {
  CompanyActions,
  type CompanyAction,
  type SagaAction,
} from '../ports/company-actions.ts';

/** Suspends or reactivates a company, or acts on one of its stopped sagas, on behalf of an operator with a reason. */
@Injectable()
export class ChangeCompanyStatusUseCase {
  constructor(private readonly actions: CompanyActions) {}

  /**
   * Suspends a company so its users and tokens stop working, on behalf of the operator.
   * @param action Company, operator and reason.
   * @returns Its status afterwards.
   * @throws CompanyNotFoundError if the company does not exist.
   * @throws PeerUnavailableError if identity does not answer.
   */
  suspend(action: CompanyAction): Promise<CompanyStatus> {
    return this.actions.suspend(action);
  }

  /**
   * Reactivates a suspended company.
   * @param action Company, operator and reason.
   * @returns Its status afterwards.
   * @throws CompanyNotFoundError if the company does not exist.
   * @throws PeerUnavailableError if identity does not answer.
   */
  reactivate(action: CompanyAction): Promise<CompanyStatus> {
    return this.actions.reactivate(action);
  }

  /**
   * Retries, compensates or resolves a saga of the company that waits for a person.
   * @param action Company, saga, decision, operator and reason.
   * @returns The saga's status afterwards.
   * @throws CompanyNotFoundError if the saga does not exist in the company.
   * @throws SagaNotStoppedError if the saga no longer waits for a person.
   * @throws PeerUnavailableError if the sagas service does not answer.
   */
  interveneSaga(action: SagaAction): Promise<SagaInterventionResult> {
    return this.actions.interveneSaga(action);
  }
}
