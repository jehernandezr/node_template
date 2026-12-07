import type { SagaStatus } from '../model/saga-status.enum.ts';

/** The status of a tracked saga, as its requester reads it. */
export interface TrackedSagaView {
  readonly sagaId: string;
  readonly type: string;
  readonly status: SagaStatus;
  readonly startedAt: Date;
  /** When it finished; `null` while it can still change something. */
  readonly finishedAt: Date | null;
}
