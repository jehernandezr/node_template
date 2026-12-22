import type { UserRef } from '@contracts/platform';

/** Maintenance of the file records across every tenant of the service. */
export abstract class FileMaintenance {
  /**
   * Deletes the records still waiting for their bytes that were created before a moment.
   * @param before Records created before this moment are deleted.
   * @returns The storage key of each deleted record, for deleting any bytes it got.
   */
  abstract expireAbandoned(before: Date): Promise<readonly string[]>;

  /**
   * Files of every tenant whose retention ended before a moment, oldest first.
   * @param before Files whose `deleteAfter` is before this moment are listed.
   * @param limit Most files listed.
   * @returns The tenant and id of each file.
   */
  abstract retainedUntil(
    before: Date,
    limit: number,
  ): Promise<readonly { tenantId: string; fileId: string }[]>;

  /**
   * Bytes the ready files of each tenant take, across every shard.
   * @returns The total of each tenant with ready files.
   */
  abstract readyBytesByTenant(): Promise<ReadonlyMap<string, number>>;

  /**
   * Puts another user in place of an erased one as the uploader of every file.
   * @param userId Erased user.
   * @param replacement User left in its place.
   * @returns How many files changed.
   */
  abstract replaceUploader(
    userId: string,
    replacement: UserRef,
  ): Promise<number>;
}
