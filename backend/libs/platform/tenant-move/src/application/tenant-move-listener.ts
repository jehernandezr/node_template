import type { TenantErasure, TenantMoveRef } from '@contracts/platform';

/**
 * What a service does besides moving its shard rows: data that lives outside the shards (the bytes of files in the
 * region's bucket), the directory change, the cancellation and the erasure. Every method is retried with its step, so each one is
 * idempotent.
 */
export abstract class TenantMoveListener {
  /**
   * Before each copy round of `sync`, and once more in `finalize` after the copy is verified with writes closed.
   * @param move Move being copied.
   * @returns Once the copy outside the shards is done.
   */
  abstract copying(move: TenantMoveRef): Promise<void>;

  /**
   * In `cleanup`, after the tenant's rows are deleted from the source and before the source fences are lowered.
   * @param move Move whose source was deleted.
   * @returns Once the data outside the shards is deleted too.
   */
  abstract cleanedUp(move: TenantMoveRef): Promise<void>;

  /**
   * After reopening the writes on the target, once the service points to it. Retried until it completes, so it is
   * idempotent.
   * @param move Switched move.
   */
  abstract switched(move: TenantMoveRef): Promise<void>;

  /**
   * After discarding the copy. Idempotent.
   * @param move Aborted move.
   */
  abstract aborted(move: TenantMoveRef): Promise<void>;

  /**
   * In `erase`, with the tenant's writes fenced and before its rows are deleted, so the service can still read them.
   * Repeated when the erasure is, also after some rows are already gone.
   * @param erasure Erased tenant.
   * @returns Once the data outside the shards is deleted.
   */
  abstract erasing(erasure: TenantErasure): Promise<void>;
}
