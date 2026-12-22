import type { Validity } from './validity.ts';

/** Checks on `Validity` windows, so prices, promotions and tax rules read dates the same way. */
export class ValidityWindow {
  /**
   * Whether the window covers the date.
   * @param window Window to check.
   * @param at Date of the quote.
   * @returns `true` from `validFrom` inclusive until `validTo` exclusive.
   */
  static covers(window: Validity, at: Date): boolean {
    return (
      window.validFrom.getTime() <= at.getTime() &&
      (window.validTo === null || at.getTime() < window.validTo.getTime())
    );
  }

  /**
   * Whether two windows share at least one instant.
   * @param a First window.
   * @param b Second window.
   * @returns `true` when they overlap.
   */
  static overlap(a: Validity, b: Validity): boolean {
    const aEndsAfterB =
      a.validTo === null || b.validFrom.getTime() < a.validTo.getTime();
    const bEndsAfterA =
      b.validTo === null || a.validFrom.getTime() < b.validTo.getTime();
    return aEndsAfterB && bEndsAfterA;
  }
}
