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
