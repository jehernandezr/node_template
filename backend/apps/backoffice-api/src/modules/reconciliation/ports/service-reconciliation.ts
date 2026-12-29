import type { ServiceReconciliationExceptions } from '@contracts/backoffice-api';
import type {
  ReconcilePaymentsInput,
  ReconcilePaymentsResult,
} from '@contracts/billing';
import type { ReconciliationExceptionChange } from '@contracts/platform';

/** Runs billing's payment reconciliation and reads, assigns and resolves the reconciliation exceptions of the services that reconcile, through their internal API. */
export abstract class ServiceReconciliation {
  /**
   * The open exceptions of every service that reconciles.
   * @returns One entry per service, empty and unavailable when it did not answer.
   */
  abstract exceptions(): Promise<ServiceReconciliationExceptions[]>;

  /**
   * Gives an open exception to a person.
   * @param service Service that recorded it.
   * @param exceptionId Id of the exception.
   * @param ownerId Person who will work it.
   * @returns Whether it was open and is now theirs.
   * @throws UnknownServiceError if the service does not reconcile.
   * @throws PeerUnavailableError if the service does not answer.
   */
  abstract assign(
    service: string,
    exceptionId: string,
    ownerId: string,
  ): Promise<ReconciliationExceptionChange>;

  /**
   * Closes an open exception.
   * @param service Service that recorded it.
   * @param exceptionId Id of the exception.
   * @param resolvedBy Operator who resolved it.
   * @param resolution What explains or fixed the movement.
   * @returns Whether it was open and is now closed.
   * @throws UnknownServiceError if the service does not reconcile.
   * @throws PeerUnavailableError if the service does not answer.
   */
  abstract resolve(
    service: string,
    exceptionId: string,
    resolvedBy: string,
    resolution: string,
  ): Promise<ReconciliationExceptionChange>;

  /**
   * Reconciles billing's settlement report of a window.
   * @param report Tenant, run name, window and settlement lines.
   * @returns What matched and the exceptions the run opened and closed.
   * @throws PeerUnavailableError if billing does not answer.
   */
  abstract reconcilePayments(
    report: ReconcilePaymentsInput,
  ): Promise<ReconcilePaymentsResult>;
}
