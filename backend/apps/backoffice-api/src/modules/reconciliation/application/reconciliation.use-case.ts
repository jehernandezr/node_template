import { Injectable } from '@nestjs/common';
import type { ReconciliationOverview } from '@contracts/backoffice-api';
import type {
  ReconcilePaymentsInput,
  ReconcilePaymentsResult,
} from '@contracts/billing';
import type { ReconciliationExceptionChange } from '@contracts/platform';
import { LoggerPort } from '@platform/observability';
import { ServiceReconciliation } from '../ports/service-reconciliation.ts';

/** An assignment an operator asks for. */
export interface ExceptionAssignment {
  readonly service: string;
  readonly exceptionId: string;
  readonly ownerId: string;
  readonly operatorId: string;
}

/** A resolution an operator records. */
export interface ExceptionResolution {
  readonly service: string;
  readonly exceptionId: string;
  readonly operatorId: string;
  readonly resolution: string;
}

/**
 * Lists the open reconciliation exceptions of every service, assigns and resolves them on behalf of an operator, and runs
 * billing's payment reconciliation with the settlement report an operator sends.
 */
@Injectable()
export class ReconciliationUseCase {
  constructor(
    private readonly services: ServiceReconciliation,
    private readonly logger: LoggerPort,
  ) {}

  /**
   * The open exceptions of every service that reconciles.
   * @returns One entry per service, marked unavailable when it did not answer.
   */
  async overview(): Promise<ReconciliationOverview> {
    return { services: await this.services.exceptions() };
  }

  /**
   * Gives an exception to a person and logs the operator who did it.
   * @param request Service, exception, new owner and operator.
   * @returns Whether it was open and is now theirs.
   * @throws UnknownServiceError if the service does not reconcile.
   * @throws PeerUnavailableError if the service does not answer.
   */
  async assign(
    request: ExceptionAssignment,
  ): Promise<ReconciliationExceptionChange> {
    const result = await this.services.assign(
      request.service,
      request.exceptionId,
      request.ownerId,
    );
    this.logger.info('An operator assigned a reconciliation exception', {
      service: request.service,
      exceptionId: request.exceptionId,
      ownerId: request.ownerId,
      operatorId: request.operatorId,
      changed: result.changed,
    });
    return result;
  }

  /**
   * Resolves an exception in the name of the operator.
   * @param request Service, exception, operator and resolution.
   * @returns Whether it was open and is now closed.
   * @throws UnknownServiceError if the service does not reconcile.
   * @throws PeerUnavailableError if the service does not answer.
   */
  async resolve(
    request: ExceptionResolution,
  ): Promise<ReconciliationExceptionChange> {
    const result = await this.services.resolve(
      request.service,
      request.exceptionId,
      request.operatorId,
      request.resolution,
    );
    this.logger.info('An operator resolved a reconciliation exception', {
      service: request.service,
      exceptionId: request.exceptionId,
      operatorId: request.operatorId,
      changed: result.changed,
    });
    return result;
  }

  /**
   * Reconciles billing's settlement report of a window and logs the operator who sent it.
   * @param report Tenant, run name, window and settlement lines.
   * @param operatorId Operator who sent the report.
   * @returns What matched and the exceptions the run opened and closed.
   * @throws PeerUnavailableError if billing does not answer.
   */
  async reconcilePayments(
    report: ReconcilePaymentsInput,
    operatorId: string,
  ): Promise<ReconcilePaymentsResult> {
    const result = await this.services.reconcilePayments(report);
    this.logger.info('An operator ran the payment reconciliation', {
      tenantId: report.tenantId,
      run: report.run,
      operatorId,
      ...result,
    });
    return result;
  }
}
