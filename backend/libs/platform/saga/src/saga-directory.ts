import { type SagaStatus } from './saga.enum.ts';

/** Saga directory in the catalog: finds a saga's shard by its id without walking every shard. */
export abstract class SagaDirectory {
  /**
   * Records where a saga lives and who requested it; recording it again changes nothing.
   * @param entry Saga id, type, tenant and requester.
   */
  abstract record(entry: SagaDirectoryEntry): Promise<void>;

  /**
   * Reads the entry of a saga.
   * @param sagaId Saga to read.
   * @returns The entry, or `undefined`.
   */
  abstract find(sagaId: string): Promise<SagaDirectoryEntry | undefined>;
}

/** Where a tracked saga lives and who requested it. */
export interface SagaDirectoryEntry {
  readonly sagaId: string;
  /** Type of the saga, as its definition declares it. */
  readonly type: string;
  /** Tenant in whose shard the saga's log lives. */
  readonly tenantId: string;
  /** Who requested the saga: only they can read its status. */
  readonly requestedBy: string;
}

/** The status of a tracked saga, as its requester reads it. */
export interface TrackedSagaView {
  readonly sagaId: string;
  readonly type: string;
  readonly status: SagaStatus;
  readonly startedAt: Date;
  /** When it finished; `null` while it can still change something. */
  readonly finishedAt: Date | null;
}
