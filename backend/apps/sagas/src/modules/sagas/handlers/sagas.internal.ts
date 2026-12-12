import { Injectable } from '@nestjs/common';
import type { TenantDirectoryRef, TenantSagas } from '@contracts/platform';
import {
  GetSagaCall,
  SagasTenantSagasCall,
  type GetSagaRequest,
  type SagaLookup,
} from '@contracts/sagas';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { CallOutcome } from '@platform/primitives';
import { ListUnsettledSagasUseCase } from '../application/list-unsettled-sagas.use-case.ts';
import { ReadSagaUseCase } from '../application/read-saga.use-case.ts';

/** Internal calls of the sagas service: one saga by its id and the unsettled sagas of a tenant. */
@Injectable()
export class SagasInternalHandler {
  constructor(
    private readonly reader: ReadSagaUseCase,
    private readonly unsettled: ListUnsettledSagasUseCase,
  ) {}

  /**
   * Reads a saga by its id, for the service that started it.
   * @param input Saga id.
   * @returns The saga, or `null` inside when it does not exist.
   */
  @InternalHandler(GetSagaCall)
  async getSaga(input: GetSagaRequest): Promise<HandlerResult<SagaLookup>> {
    return {
      outcome: CallOutcome.success({
        saga: await this.reader.byId(input.sagaId),
      }),
    };
  }

  /**
   * Lists the sagas of a tenant that have not finished, for the company console.
   * @param input Tenant to read.
   * @returns Its unsettled sagas, newest first.
   */
  @InternalHandler(SagasTenantSagasCall)
  async listUnsettled(
    input: TenantDirectoryRef,
  ): Promise<HandlerResult<TenantSagas>> {
    return {
      outcome: CallOutcome.success(await this.unsettled.execute(input)),
    };
  }
}
