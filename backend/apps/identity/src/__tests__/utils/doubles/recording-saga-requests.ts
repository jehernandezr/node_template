import type { SagaStartRequest } from '../../../shared/sagas/saga-requests.ts';
import { SagaRequests } from '../../../shared/sagas/saga-requests.ts';

/** Records the sagas identity asks for, can refuse them, and answers which ones are still in progress. */
export class RecordingSagaRequests extends SagaRequests {
  readonly started: SagaStartRequest[] = [];
  readonly unsettled = new Set<string>();
  failure: Error | null = null;

  override async start(start: SagaStartRequest): Promise<void> {
    if (this.failure !== null) {
      throw this.failure;
    }
    this.started.push(start);
  }

  override async isUnsettled(sagaId: string): Promise<boolean> {
    return this.unsettled.has(sagaId);
  }
}
