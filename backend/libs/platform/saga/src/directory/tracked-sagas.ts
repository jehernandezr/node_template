import type { Sagas } from '../engine/sagas.ts';
import { SagaStatus } from '../model/saga-status.enum.ts';
import type { SagaStore } from '../store/saga-store.ts';
import type { SagaDirectory } from './saga-directory.ts';
import type { TrackedSagaStart } from './tracked-saga-start.ts';
import type { TrackedSagaView } from './tracked-saga-view.ts';

/**
 * Starts sagas that someone queries by their id: each one is recorded in the catalog directory with its tenant and
 * requester, then started in the shard of that tenant, acting as the requester. The saga runs until it finishes or
 * pauses; if it pauses, `SagaRecoveryJob` resumes it.
 */
export class TrackedSagas {
  /** Statuses in which the saga no longer changes anything. */
  private static readonly FINISHED: ReadonlySet<SagaStatus> = new Set([
    SagaStatus.Completed,
    SagaStatus.Compensated,
    SagaStatus.CompensationFailed,
  ]);

  /** Finished successfully or fully undone: nothing is left half done. */
  private static readonly SETTLED: ReadonlySet<SagaStatus> = new Set([
    SagaStatus.Completed,
    SagaStatus.Compensated,
  ]);

  /**
   * @param sagas Starts the sagas.
   * @param store Reads their instances.
   * @param directory Where each saga lives and who requested it.
   */
  constructor(
    private readonly sagas: Sagas,
    private readonly store: SagaStore,
    private readonly directory: SagaDirectory,
  ) {}

  /**
   * Records the saga, then starts it with its id as idempotency key. If the process crashes between the two writes,
   * the requester never received the id, and an entry without an instance reads like a saga that does not exist.
   * @param start Definition, id, tenant, requester, state and deadline.
   */
  async start<TState>(start: TrackedSagaStart<TState>): Promise<void> {
    await this.directory.record({
      sagaId: start.sagaId,
      type: this.sagas.typeOf(start.definition),
      tenantId: start.tenantId,
      requestedBy: start.requestedBy,
    });
    await this.sagas.start(start.definition, start.state, {
      sagaId: start.sagaId,
      idempotencyKey: start.sagaId,
      ...(start.deadlineMs === undefined
        ? {}
        : { deadlineMs: start.deadlineMs }),
      context: { tenantId: start.tenantId, actorId: start.requestedBy },
    });
  }

  /**
   * Whether the saga can still change something: it runs, waits for a retry, compensates or asks for intervention. A
   * saga that never got to start is not in progress.
   * @param sagaId Saga to check.
   * @returns `true` when in progress.
   */
  async isUnsettled(sagaId: string): Promise<boolean> {
    const entry = await this.directory.find(sagaId);
    if (entry === undefined) {
      return false;
    }
    const instance = await this.store.forTenant(entry.tenantId).get(sagaId);
    return instance !== null && !TrackedSagas.SETTLED.has(instance.status);
  }

  /**
   * Reads the status of a saga for the one who requested it.
   * @param sagaId Saga to read.
   * @param requestedBy Who asks; anyone else reads nothing.
   * @returns The view, or `undefined` if the saga does not exist or someone else requested it.
   */
  async view(
    sagaId: string,
    requestedBy: string,
  ): Promise<TrackedSagaView | undefined> {
    const entry = await this.directory.find(sagaId);
    if (entry === undefined || entry.requestedBy !== requestedBy) {
      return undefined;
    }
    const instance = await this.store.forTenant(entry.tenantId).get(sagaId);
    if (instance === null) {
      return undefined;
    }
    return {
      sagaId: instance.id,
      type: entry.type,
      status: instance.status,
      startedAt: instance.createdAt,
      finishedAt: TrackedSagas.FINISHED.has(instance.status)
        ? instance.updatedAt
        : null,
    };
  }
}
