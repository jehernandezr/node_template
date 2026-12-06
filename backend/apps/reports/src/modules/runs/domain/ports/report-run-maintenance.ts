import type { UserRef } from '@contracts/platform';
import type { ErasedReportRuns } from '@contracts/reports';

/** A run of some tenant, for the jobs that walk all shards. */
export interface TenantRun {
  readonly tenantId: string;
  readonly runId: string;
}

/** A queued or running run past its deadline, with the version it was read in. */
export interface StalledRun extends TenantRun {
  readonly version: number;
}

/** Maintenance of the runs of all tenants, in all shards. */
export abstract class ReportRunMaintenance {
  /**
   * Marks as expired the ready runs whose result expired before `now` and returns them.
   * @param now Current instant.
   * @returns The expired runs with their tenants.
   */
  abstract expireBefore(now: Date): Promise<readonly TenantRun[]>;
  /**
   * Finds the expired runs that still hold a result, because an earlier discard failed, so they are discarded again.
   * @returns The expired runs with a result, with their tenants.
   */
  abstract pendingDiscards(): Promise<readonly TenantRun[]>;
  /**
   * Finds the queued or running runs that nothing has written since before `cutoff`, leaving out fenced tenants.
   * @param cutoff Instant before which a pending run counts as stalled.
   * @returns The stalled runs with their tenants and versions.
   */
  abstract stalledBefore(cutoff: Date): Promise<readonly StalledRun[]>;
  /**
   * Sets `replacement` as the requester of the runs the user requested.
   * @param userId User to replace.
   * @param replacement Anonymous user that takes its place.
   * @returns The runs it changed, by tenant.
   */
  abstract replaceRequester(
    userId: string,
    replacement: UserRef,
  ): Promise<ErasedReportRuns[]>;

  /**
   * Puts `user` back as the requester of the reported runs where `replacement` still stands in its place.
   * @param user User to give the runs back to.
   * @param replacement Anonymous user that took its place.
   * @param erased Runs the erase changed.
   * @returns How many runs changed.
   */
  abstract restoreRequester(
    user: UserRef,
    replacement: UserRef,
    erased: readonly ErasedReportRuns[],
  ): Promise<number>;
}
