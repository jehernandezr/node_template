import {
  AssignReconciliationExceptionRoute,
  ListReconciliationExceptionsRoute,
  ReconcileBillingPaymentsRoute,
  ResolveReconciliationExceptionRoute,
  type AssignReconciliationExceptionRequest,
  type ReconciliationOverview,
  type ResolveReconciliationExceptionRequest,
} from '@contracts/backoffice-api';
import type {
  ReconcilePaymentsInput,
  ReconcilePaymentsResult,
} from '@contracts/billing';
import type { ReconciliationExceptionChange } from '@contracts/platform';
import { ActingUser, type Actor } from '@platform/auth';
import { CurrentActor, Endpoint, Input, Resource } from '@platform/http/nest';
import { BackofficeApiResource } from '../../../shared/enums/backoffice-api-resource.enum.ts';
import { ReconciliationUseCase } from '../application/reconciliation.use-case.ts';

/**
 * HTTP routes of the reconciliation exceptions of every service (the open ones, their assignment and their resolution)
 * and of billing's payment reconciliation runs.
 */
@Resource(BackofficeApiResource.Reconciliation)
export class ReconciliationController {
  constructor(private readonly reconciliation: ReconciliationUseCase) {}

  /**
   * Lists the open exceptions of every service that reconciles.
   * @returns One entry per service.
   */
  @Endpoint(ListReconciliationExceptionsRoute)
  listReconciliationExceptions(): Promise<ReconciliationOverview> {
    return this.reconciliation.overview();
  }

  /**
   * Gives an exception to a person on behalf of the operator.
   * @param input Service, exception and new owner.
   * @param actor Operator, authenticated with a backoffice token.
   * @returns Whether it was open and is now theirs.
   */
  @Endpoint(AssignReconciliationExceptionRoute)
  assignReconciliationException(
    @Input() input: AssignReconciliationExceptionRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<ReconciliationExceptionChange> {
    return this.reconciliation.assign({
      service: input.service,
      exceptionId: input.exceptionId,
      ownerId: input.ownerId,
      operatorId: ActingUser.of(actor).userId,
    });
  }

  /**
   * Resolves an exception in the name of the operator.
   * @param input Service, exception and resolution.
   * @param actor Operator, authenticated with a backoffice token.
   * @returns Whether it was open and is now closed.
   */
  @Endpoint(ResolveReconciliationExceptionRoute)
  resolveReconciliationException(
    @Input() input: ResolveReconciliationExceptionRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<ReconciliationExceptionChange> {
    return this.reconciliation.resolve({
      service: input.service,
      exceptionId: input.exceptionId,
      operatorId: ActingUser.of(actor).userId,
      resolution: input.resolution,
    });
  }

  /**
   * Reconciles billing's settlement report of a window on behalf of the operator.
   * @param input Tenant, run name, window and settlement lines.
   * @param actor Operator, authenticated with a backoffice token.
   * @returns What matched and the exceptions the run opened and closed.
   */
  @Endpoint(ReconcileBillingPaymentsRoute)
  reconcileBillingPayments(
    @Input() input: ReconcilePaymentsInput,
    @CurrentActor() actor: Actor | null,
  ): Promise<ReconcilePaymentsResult> {
    return this.reconciliation.reconcilePayments(
      input,
      ActingUser.of(actor).userId,
    );
  }
}
