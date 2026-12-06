import type { UserRef } from '@contracts/platform';
import type { ErasedTaskAuthorship } from '@contracts/tasks';

/** Maintenance of the tasks of all tenants of all shards. */
export abstract class TaskMaintenance {
  /**
   * Removes the tasks deleted before `cutoff` and returns how many.
   * @param cutoff Instant the deletion must predate.
   * @returns How many tasks were purged.
   */
  abstract purgeDeletedBefore(cutoff: Date): Promise<number>;

  /**
   * Replaces the user as author or last editor with `replacement`.
   * @param userId User to replace.
   * @param replacement Anonymous user that takes its place.
   * @returns The tasks it changed, by tenant, split into authored and last edited.
   */
  abstract replaceAuthor(
    userId: string,
    replacement: UserRef,
  ): Promise<ErasedTaskAuthorship[]>;

  /**
   * Gives `user` back the authorship of the reported tasks where `replacement` still stands in its place.
   * @param user User to give the authorship back to.
   * @param replacement Anonymous user that took its place.
   * @param erased Tasks the erase changed.
   * @returns How many tasks changed.
   */
  abstract restoreAuthor(
    user: UserRef,
    replacement: UserRef,
    erased: readonly ErasedTaskAuthorship[],
  ): Promise<number>;
}
