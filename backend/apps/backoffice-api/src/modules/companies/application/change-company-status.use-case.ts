import { Injectable } from '@nestjs/common';
import type { CompanyStatus } from '@contracts/backoffice-api';
import {
  CompanyActions,
  type CompanyAction,
} from '../ports/company-actions.ts';

/** Suspends or reactivates a company on behalf of an operator, with the reason for the audit log. */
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
}
