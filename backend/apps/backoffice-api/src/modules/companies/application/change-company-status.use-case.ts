import { Injectable } from '@nestjs/common';
import type { CompanyStatus } from '@contracts/backoffice-api';
import type {
  TenantMoveLaunch,
  TenantMoveTargetList,
} from '@contracts/identity';
import type { SagaInterventionResult } from '@contracts/sagas';
import {
  CompanyActions,
  type CompanyAction,
  type MoveAction,
  type SagaAction,
} from '../ports/company-actions.ts';

/**
 * Suspends, reactivates or moves a company, or acts on one of its stopped sagas, on behalf of an operator with a reason.
 */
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

  /**
   * Moves a company to another shard group; identity keeps the operator and the reason in its move log.
   * @param action Company, target group, operator and reason.
   * @returns The move and the saga that runs it.
   * @throws CompanyNotFoundError if the company does not exist.
   * @throws CompanyMoveRefusedError if the company cannot move, is already moving or the group is not a target.
   * @throws PeerUnavailableError if identity does not answer.
   */
  move(action: MoveAction): Promise<TenantMoveLaunch> {
    return this.actions.move(action);
  }

  /**
   * The shard groups a company can move to.
   * @param tenantId Company to move.
   * @returns The groups and their regions.
   * @throws PeerUnavailableError if identity does not answer.
   */
  moveTargets(tenantId: string): Promise<TenantMoveTargetList> {
    return this.actions.moveTargets(tenantId);
  }
}
