import type { Saga } from './saga.ts';

/** The sagas a service owns, which its `SagaManager` registers at bootstrap. */
export class SagaDefinitions {
  /**
   * @param sagas The sagas of the service.
   */
  constructor(readonly sagas: readonly Saga<never>[]) {}
}
