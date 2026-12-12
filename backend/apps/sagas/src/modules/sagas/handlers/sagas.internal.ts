import { Injectable } from '@nestjs/common';
import {
  GetSagaCall,
  type GetSagaRequest,
  type SagaLookup,
} from '@contracts/sagas';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { CallOutcome } from '@platform/primitives';
import { ReadSagaUseCase } from '../application/read-saga.use-case.ts';

/** Internal calls of the sagas a service started. */
@Injectable()
export class SagasInternalHandler {
  constructor(private readonly reader: ReadSagaUseCase) {}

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
}
