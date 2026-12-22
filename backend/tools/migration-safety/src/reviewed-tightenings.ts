/**
 * Expand migrations whose tightening of an existing table a review accepted, each with its reason. The check lets
 * their tightenings through, never their destructive statements. A new entry
 * needs the same review: a tightening otherwise belongs in a `MigrationPhase.Contract` migration of a later release.
 */
export class ReviewedTightenings {
  private static readonly REVIEWED: ReadonlyMap<string, string> = new Map([
    [
      'AllowSkippedDeliveries1796100300001',
      'it replaces the status check with one that also allows skipped, so every status the previous release writes passes',
    ],
    [
      'ReserveEmailMessages1796100400001',
      'it replaces the status check with one that also allows sending, so every status the previous release writes passes',
    ],
    [
      'ReservePaymentAttempts1796200500001',
      'the unique key covers attempt, a column the same migration adds, and the defaults it drops from attempt and requested_at would fail the inserts of a release that does not write them; it shipped before any environment was deployed',
    ],
    [
      'AddCustomerGuests1795001400003',
      'the new unique email key covers only the registered statuses, a subset of the rows the key it replaces already kept unique, so every row the previous release writes passes',
    ],
    [
      'AddCustomerPhones1795001400004',
      'the unique phone key covers only rows with a phone, a column the same migration adds and the previous release never writes, so every row it writes passes',
    ],
    [
      'AddLongJobPlacement1794800001108',
      'the check covers only placement, a column the same migration adds with the default worker, which the check allows and the previous release never writes',
    ],
  ]);

  /**
   * Whether a review accepted the tightenings of a migration class.
   * @param className Name of the migration class.
   * @returns `true` for a reviewed class.
   */
  accepts(className: string): boolean {
    return ReviewedTightenings.REVIEWED.has(className);
  }
}
