import { Injectable } from '@nestjs/common';
import type { CompanyStatus } from '@contracts/backoffice-api';
import type {
  RevokedSessions,
  TenantDeletionLaunch,
  TenantMoveLaunch,
  TenantMoveTargetList,
} from '@contracts/identity';
import type { SagaInterventionResult } from '@contracts/sagas';
import {
  CompanyActions,
  type CompanyAction,
  type MemberAction,
  type MoveAction,
  type SagaAction,
} from '../ports/company-actions.ts';

/**
 * Suspends, reactivates, moves or closes a company, acts on one of its stopped sagas or revokes the sessions of a member, on
 * behalf of an operator.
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
   * @throws CompanyActionRefusedError if the company cannot move, is already moving or the group is not a target.
   * @throws PeerUnavailableError if identity does not answer.
   */
  move(action: MoveAction): Promise<TenantMoveLaunch> {
    return this.actions.move(action);
  }

  /**
   * Closes a suspended company for good: billing archives its invoices and every service erases it.
   * @param action Company, operator and reason.
   * @returns The erasure and the saga that runs it.
   * @throws CompanyNotFoundError if the company does not exist.
   * @throws CompanyActionRefusedError if the company is not a suspended organization or shares members.
   * @throws PeerUnavailableError if identity does not answer.
   */
  delete(action: CompanyAction): Promise<TenantDeletionLaunch> {
    return this.actions.delete(action);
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

  /**
   * Revokes every session of a member as compromised, so the tokens issued before now stop working.
   * @param action Company, member and operator.
   * @returns How many sessions were closed.
   * @throws MemberNotFoundError if identity does not have the member.
   * @throws PeerUnavailableError if identity does not answer.
   */
  revokeSessions(action: MemberAction): Promise<RevokedSessions> {
    return this.actions.revokeSessions(action);
  }
}
