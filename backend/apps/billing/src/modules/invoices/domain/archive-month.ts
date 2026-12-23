/**
 * A calendar month in UTC, the period the invoices of a tenant are archived by: those issued from its first instant
 * up to the first instant of the next month. A month is closed once the month after it has ended too, so the payments
 * and retries of its invoices have settled before they are archived.
 */
export class ArchiveMonth {
  private constructor(
    readonly year: number,
    readonly month: number,
  ) {}

  /**
   * The month an instant falls in.
   * @param instant Instant to place.
   * @returns Its month in UTC.
   */
  static of(instant: Date): ArchiveMonth {
    return new ArchiveMonth(
      instant.getUTCFullYear(),
      instant.getUTCMonth() + 1,
    );
  }

  /**
   * The first instant after the closed months: the start of the month before the one `now` falls in.
   * @param now Reference instant.
   * @returns The instant every closed month ends at or before.
   */
  static closedBefore(now: Date): Date {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  }

  /** The month as `YYYY-MM`. */
  get label(): string {
    return `${String(this.year).padStart(4, '0')}-${String(this.month).padStart(2, '0')}`;
  }

  /** Its first instant. */
  get start(): Date {
    return new Date(Date.UTC(this.year, this.month - 1, 1));
  }

  /** The first instant of the next month, which the month does not include. */
  get end(): Date {
    return new Date(Date.UTC(this.year, this.month, 1));
  }
}
