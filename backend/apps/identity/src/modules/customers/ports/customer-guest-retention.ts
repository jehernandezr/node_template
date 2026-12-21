/** A business and the days it keeps its unclaimed guests. */
export interface GuestRetention {
  readonly tenantId: string;
  readonly days: number;
}

/** Erasure of the guests nobody claimed, by the retention each business sets. */
export abstract class CustomerGuestRetention {
  /**
   * Erases the email and name of the unclaimed guests older than their business's retention.
   * @param retentions The businesses that set a retention, with their days.
   * @param now Instant of the erasure; a guest created before `now` minus its business's days is erased.
   * @returns How many guests were erased.
   */
  abstract eraseUnclaimed(
    retentions: readonly GuestRetention[],
    now: Date,
  ): Promise<number>;
}
