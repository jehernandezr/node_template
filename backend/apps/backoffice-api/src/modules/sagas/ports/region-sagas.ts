import type {
  RegionSagas as RegionSagasView,
  SagaDetail,
} from '@contracts/sagas';

/** Reads the sagas of the region from the sagas service. */
export abstract class RegionSagas {
  /**
   * The unfinished sagas of every company.
   * @returns The sagas with their company, newest first.
   * @throws PeerUnavailableError if the sagas service does not answer.
   */
  abstract list(): Promise<RegionSagasView>;

  /**
   * A saga with its trace and its step journal.
   * @param sagaId Saga to read.
   * @returns The saga.
   * @throws SagaNotFoundError if it does not exist.
   * @throws PeerUnavailableError if the sagas service does not answer.
   */
  abstract describe(sagaId: string): Promise<SagaDetail>;
}
