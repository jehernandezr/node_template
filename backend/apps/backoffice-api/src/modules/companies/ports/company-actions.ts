import type { CompanyStatus } from '@contracts/backoffice-api';
import type {
  TenantMoveLaunch,
  TenantMoveTargetList,
} from '@contracts/identity';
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

/** The shard group an operator moves a company to, who moves it and why. */
export interface MoveAction extends CompanyAction {
  readonly targetGroup: string;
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

  /**
   * Starts the move of the company to another shard group in identity, which records the operator and the reason.
   * @param action Company, target group, operator and reason.
   * @returns The move and the saga that runs it.
   * @throws CompanyNotFoundError if the company does not exist.
   * @throws CompanyMoveRefusedError if the company cannot move, is already moving or the group is not a target.
   * @throws PeerUnavailableError if identity does not answer.
   */
  abstract move(action: MoveAction): Promise<TenantMoveLaunch>;

  /**
   * The shard groups the company can move to, from identity.
   * @param tenantId Company to move.
   * @returns The groups and their regions.
   * @throws PeerUnavailableError if identity does not answer.
   */
  abstract moveTargets(tenantId: string): Promise<TenantMoveTargetList>;
}
