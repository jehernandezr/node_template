import type { Decimal } from '@platform/kernel';
import { ConditionMatch } from './condition-match.ts';
import type { Conditions } from './conditions.ts';
import { PricingError } from './errors/pricing-error.ts';
import { ValidityWindow } from './validity-window.ts';
import type { Validity } from './validity.ts';

/** Unit price of an item for the lines that meet its conditions, during a validity window. */
export interface PriceEntry extends Validity {
  readonly item: string;
  readonly conditions: Conditions;
  readonly amount: Decimal;
}

/**
 * Prices of a seller in one currency. Among the entries of an item valid on the date whose conditions the line meets,
 * the one with most conditions wins, so a Tuesday IMAX price beats the IMAX price, which beats the base price.
 */
export class PriceList {
  /**
   * @param currency ISO 4217 code of every amount.
   * @param taxIncluded Whether the amounts already include the charged taxes, as consumer prices in Colombia do.
   * @param entries Every price, past and future.
   * @throws PricingError `OVERLAPPING_PRICES` if two entries of one item with the same conditions share a date.
   */
  constructor(
    readonly currency: string,
    readonly taxIncluded: boolean,
    private readonly entries: readonly PriceEntry[],
  ) {
    entries.forEach((entry, index) => {
      const clash = entries
        .slice(index + 1)
        .find(
          (other) =>
            other.item === entry.item &&
            ConditionMatch.same(entry.conditions, other.conditions) &&
            ValidityWindow.overlap(entry, other),
        );
      if (clash !== undefined) {
        throw PricingError.overlappingPrices(entry.item);
      }
    });
  }

  /**
   * Unit price of an item for a line.
   * @param item Item asked for.
   * @param attributes Attributes of the line.
   * @param at Date of the quote.
   * @returns The amount of the most specific entry, or null when none applies.
   * @throws PricingError `AMBIGUOUS_PRICE` if two entries apply with the same number of conditions.
   */
  priceOf(item: string, attributes: Conditions, at: Date): Decimal | null {
    const matching = this.entries
      .filter(
        (entry) =>
          entry.item === item &&
          ValidityWindow.covers(entry, at) &&
          ConditionMatch.satisfies(entry.conditions, attributes),
      )
      .sort(
        (a, b) =>
          Object.keys(b.conditions).length - Object.keys(a.conditions).length,
      );
    const [first, second] = matching;
    if (first === undefined) {
      return null;
    }
    if (
      second !== undefined &&
      Object.keys(second.conditions).length ===
        Object.keys(first.conditions).length
    ) {
      throw PricingError.ambiguousPrice(item);
    }
    return first.amount;
  }
}
