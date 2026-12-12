import { Injectable } from '@nestjs/common';
import { StartSagaCommand, type StartSagaPayload } from '@contracts/sagas';
import { Subscribe } from '@platform/messaging/nest';
import { StartSagaUseCase } from '../application/start-saga.use-case.ts';

/** Queue `sagas-start`: the sagas the services ask for. */
@Injectable()
export class SagasConsumer {
  constructor(private readonly starter: StartSagaUseCase) {}

  /**
   * Starts the saga a service asked for.
   * @param data Type, id, tenant, requester and initial state.
   */
  @Subscribe(StartSagaCommand)
  onStart(data: StartSagaPayload): Promise<void> {
    return this.starter.execute(data);
  }
}
