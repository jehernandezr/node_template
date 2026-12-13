import { Injectable } from '@nestjs/common';
import {
  SagasErrorCode,
  type InterveneSagaRequest,
  type SagaInterventionResult,
} from '@contracts/sagas';
import { SagasError } from '../../../shared/errors/sagas.error.ts';
import { ListUnsettledSagasUseCase } from './list-unsettled-sagas.use-case.ts';
import { SagaError, SagaErrorCode } from './saga-error.ts';
import { SagaManager } from './saga-manager.ts';
import { SagaStore } from './saga-store.ts';

/** Applies an operator's decision, from the company console, to a saga of a tenant that waits for a person. */
@Injectable()
export class InterveneSagaUseCase {
  constructor(
    private readonly sagas: SagaManager,
    private readonly store: SagaStore,
  ) {}

  /**
   * Retries, compensates or resolves the saga, in its tenant.
   * @param request Tenant, saga, decision and reason.
   * @returns The saga's status afterwards.
   * @throws SagasError `SAGAS.SAGA.NOT_FOUND` if the saga does not exist in that tenant, `SAGAS.SAGA.NOT_STOPPED` if
   *   it does not wait for a person or cannot be undone from where it stopped.
   * @throws SagaError `LeaseNotAcquired` if a run holds the saga right now.
   */
  async execute(
    request: InterveneSagaRequest,
  ): Promise<SagaInterventionResult> {
    const found = await this.store.get(request.sagaId);
    if (found === null || found.tenantId !== request.tenantId) {
      throw new SagasError(SagasErrorCode.SagaNotFound, request.sagaId);
    }
    try {
      const saved = await this.store.runIn(found, () =>
        this.sagas.intervene(
          request.sagaId,
          request.intervention,
          request.reason,
        ),
      );
      return {
        sagaId: saved.id,
        status: ListUnsettledSagasUseCase.STATUS[saved.status],
      };
    } catch (error) {
      if (
        error instanceof SagaError &&
        error.code === SagaErrorCode.InvalidState
      ) {
        throw new SagasError(SagasErrorCode.SagaNotStopped, request.sagaId);
      }
      throw error;
    }
  }
}
