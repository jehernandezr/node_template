import type { Decimal } from '@platform/kernel';
import { PricingError } from './errors/pricing-error.ts';
import type { TaxRule } from './tax-rule.ts';
import { ValidityWindow } from './validity-window.ts';

/**
 * The tax rules of a seller, versioned by date. For each tax it picks the rule of the jurisdiction of the sale over
 * the nationwide one, so a municipal rate replaces the general rate only where it is set.
 */
export class TaxRuleBook {
  /**
   * @param rules Every rule, past and future.
   * @throws PricingError `OVERLAPPING_TAX_RULES` if two rules of one tax, category and jurisdiction share a date.
   */
  constructor(private readonly rules: readonly TaxRule[]) {
    rules.forEach((rule, index) => {
      const clash = rules
        .slice(index + 1)
        .find(
          (other) =>
            other.tax === rule.tax &&
            other.category === rule.category &&
            other.jurisdiction === rule.jurisdiction &&
            ValidityWindow.overlap(rule, other),
        );
      if (clash !== undefined) {
        throw PricingError.overlappingTaxRules(rule.tax, rule.category);
      }
    });
  }

  /**
   * The rules that apply to a line: at most one per tax.
   * @param category Category of the item.
   * @param jurisdiction Jurisdiction of the sale; null for a sale with no local taxes.
   * @param unitPrice Listed unit price, compared with `fromUnitPrice`.
   * @param at Date of the sale.
   * @returns The rules, in the order of their taxes in the book.
   */
  applicable(
    category: string,
    jurisdiction: string | null,
    unitPrice: Decimal,
    at: Date,
  ): TaxRule[] {
    const valid = this.rules.filter(
      (rule) =>
        rule.category === category &&
        ValidityWindow.covers(rule, at) &&
        (rule.jurisdiction === null || rule.jurisdiction === jurisdiction),
    );
    const taxes = [...new Set(valid.map((rule) => rule.tax))];
    return taxes
      .map(
        (tax) =>
          valid.find(
            (rule) => rule.tax === tax && rule.jurisdiction !== null,
          ) ?? valid.find((rule) => rule.tax === tax),
      )
      .filter(
        (rule): rule is TaxRule =>
          rule !== undefined &&
          (rule.fromUnitPrice === null ||
            unitPrice.compareTo(rule.fromUnitPrice) >= 0),
      );
  }
}
