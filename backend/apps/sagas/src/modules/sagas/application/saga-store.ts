import { type SagaStatus } from '../domain/saga.enum.ts';
import { type SagaInstance, type StepLogEntry } from './saga-instance.ts';

/**
 * Port that persists the saga instances and their step journal. Every
 * implementation passes `runSagaStoreContract` from the module's `__tests__/utils`.
 */
export abstract class SagaStore {
  /** Sagas that `purge` deletes per call if no other limit is requested: short batches that do not lock the table. */
  static readonly DEFAULT_PURGE_LIMIT = 500;

  /**
   * A view of the store on one tenant's sagas, for reads outside that tenant's context.
   * @param tenantId Tenant of the view.
   * @returns The view.
   */
  abstract forTenant(tenantId: string): SagaStore;

  /**
   * Runs `body` in the partition of `instance`, as recovery does for each saga it resumes. A store with one partition
   * runs it as it is.
   * @param instance Saga instance.
   * @param body Work to run.
   * @returns What `body` returns.
   */
  runIn<T>(_instance: SagaInstance, body: () => Promise<T>): Promise<T> {
    return body();
  }

  /**
   * Inserts a new instance and records it in the directory, with the actor of its context as requester.
   * @throws SagaError `DuplicateSaga` if the id or the idempotency key already exist.
   * @param instance New instance.
   */
  abstract create(instance: SagaInstance): Promise<void>;

  /**
   * Returns the instance or `null`.
   * @param id Saga id.
   * @returns The instance, or `null`.
   */
  abstract get(id: string): Promise<SagaInstance | null>;

  /**
   * Returns the instance with this idempotency key, or `null`.
   * @param key Idempotency key.
   * @returns The instance, or `null`.
   */
  abstract findByIdempotencyKey(key: string): Promise<SagaInstance | null>;

  /**
   * The directory entry of a saga, whatever tenant it acts for.
   * @param sagaId Saga id.
   * @returns Its type, tenant and requester, or `null` when the store never recorded it.
   */
  abstract entry(sagaId: string): Promise<SagaDirectoryEntry | null>;

  /**
   * Atomically checks the lease token and the version, and writes
   * the instance and the optional journal entry together. An entry that already
   * exists for the same step and direction is replaced. Returns the saved
   * instance, with the version bumped by one.
   * @param write Instance, entry and guards.
   * @returns The stored instance.
   * @throws SagaError `NotFound` if the saga does not exist, `LeaseLost` if the token
   *   does not match and `ConcurrentModification` if the version does not match; in all
   *   three cases nothing is written.
   */
  abstract commitStep(write: FencedWrite): Promise<SagaInstance>;

  /**
   * Guarded write of a `Dispatched` entry together with the instance.
   * @param write Instance, entry and guards.
   * @returns The stored instance.
   * @throws SagaError `InvalidState` if the entry is not in `Dispatched`, and those of `commitStep`.
   */
  abstract dispatchStep(write: DispatchWrite): Promise<SagaInstance>;

  /**
   * Journal of a saga, ordered by step index and, within it, forward before compensation.
   * @param sagaId Saga id.
   * @returns The entries.
   */
  abstract steps(sagaId: string): Promise<StepLogEntry[]>;

  /**
   * Instances that need a run: `Running` or `Compensating` with an
   * expired lease, or `Suspended` with `nextAttemptAt <= now`. Oldest
   * first (`updatedAt`, then `id`), of the given types only. With several shards it walks all of them.
   * @param now Current instant.
   * @param limit Maximum instances.
   * @param types Saga types to look for; `null` for every type.
   * @returns The instances.
   */
  abstract findRecoverable(
    now: Date,
    limit: number,
    types: readonly string[] | null,
  ): Promise<SagaInstance[]>;

  /**
   * Sagas of the store's tenant that have not finished: every status but `Completed` and `Compensated`,
   * newest first (`createdAt`, then `id`).
   * @param limit Maximum instances.
   * @returns The instances.
   */
  abstract unsettled(limit: number): Promise<SagaInstance[]>;

  /**
   * Sagas of every tenant that have not finished, with the same order as `unsettled`. It walks every shard.
   * @param limit Maximum instances.
   * @returns The instances.
   */
  abstract unsettledInRegion(limit: number): Promise<SagaInstance[]>;

  /**
   * Takes the lease for `token` until `until` if it is free or expired.
   * @param id Saga id.
   * @param token Token of the run.
   * @param until Lease end.
   * @param now Current instant.
   * @returns Whether it was taken.
   */
  abstract tryAcquireLease(
    id: string,
    token: string,
    until: Date,
    now: Date,
  ): Promise<boolean>;

  /**
   * Extends the lease if `token` still holds it. Returns `false` if it was lost.
   * @param id Saga id.
   * @param token Token of the run.
   * @param until New lease end.
   * @returns Whether it was renewed.
   */
  abstract renewLease(id: string, token: string, until: Date): Promise<boolean>;

  /**
   * Releases the lease if `token` holds it.
   * @param id Saga id.
   * @param token Token of the run.
   */
  abstract releaseLease(id: string, token: string): Promise<void>;

  /**
   * Deletes the sagas that finished successfully (`Completed`, `Compensated`) and their journal. Returns how many.
   * @param options Cutoff and limit.
   * @returns How many were deleted.
   */
  abstract purge(options: SagaPurge): Promise<number>;
}

/** Write that the store accepts only if the version and the lease token still match. */
export interface FencedWrite {
  /** New state of the instance. Its `version` and its lease fields are ignored: the store manages them. */
  readonly instance: SagaInstance;
  readonly expectedVersion: number;
  readonly leaseToken: string;
  /** Journal entry written together with the instance, if any. */
  readonly step?: StepLogEntry;
}

/** Guarded write that records the dispatch of a step. */
export interface DispatchWrite extends FencedWrite {
  readonly step: StepLogEntry;
}

/** What `SagaStore.purge` deletes. */
export interface SagaPurge {
  /** Deletes the `Completed` or `Compensated` sagas whose last update is earlier than this instant. */
  readonly before: Date;
  /** Maximum sagas per call. By default, `SagaStore.DEFAULT_PURGE_LIMIT`. */
  readonly limit?: number;
}

/** What the store records about a saga, whatever tenant it acts for. */
export interface SagaDirectoryEntry {
  readonly sagaId: string;
  /** Type of the saga, as its definition declares it. */
  readonly type: string;
  /** Tenant the saga acts for. */
  readonly tenantId: string;
  /** Who requested the saga, when someone did: only they can read its status. */
  readonly requestedBy: string | null;
}

/** The status of a saga, as its requester reads it. */
export interface TrackedSagaView {
  readonly sagaId: string;
  readonly type: string;
  readonly status: SagaStatus;
  readonly startedAt: Date;
  /** When it finished; `null` while it can still change something. */
  readonly finishedAt: Date | null;
}
