import type { StartSagaPayload } from '@contracts/sagas';

/** The sagas identity asks the sagas service for, and how it follows them. */
export abstract class SagaRequests {
  /**
   * Asks the sagas service to start a saga. The request leaves through the outbox, so it is sent once the
   * transaction commits; a second request with the same saga id changes nothing.
   * @param start Type, id, tenant, requester and initial state.
   */
  abstract start(start: StartSagaPayload): Promise<void>;

  /**
   * Whether a saga can still change something: it runs, waits for a retry, compensates or asks for a person. A saga
   * the sagas service has not recorded yet is not in progress.
   * @param sagaId Saga to check.
   * @returns `true` when in progress.
   * @throws SagasUnavailableError when the sagas service does not answer.
   */
  abstract isUnsettled(sagaId: string): Promise<boolean>;
}
