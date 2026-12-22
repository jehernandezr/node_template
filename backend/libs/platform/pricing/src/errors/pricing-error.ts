import { FailureKind, PlatformError } from '@platform/kernel';
import { PricingErrorCode } from './pricing-error-code.enum.ts';

/** Error of `@platform/pricing`. None is fixed by retrying. */
export class PricingError extends PlatformError {
  override readonly code: PricingErrorCode;

  private constructor(code: PricingErrorCode, message: string) {
    super(message, { failureKind: FailureKind.Permanent });
    this.code = code;
  }

  /**
   * No price applies to the item.
   * @param item Item asked for.
   * @param at Date of the quote.
   * @returns The error.
   */
  static itemNotPriced(item: string, at: Date): PricingError {
    return new PricingError(
      PricingErrorCode.ItemNotPriced,
      `no price applies to ${item} on ${at.toISOString()}`,
    );
  }

  /**
   * A line asks for a quantity that is not a positive whole number.
   * @param item Item of the line.
   * @param quantity Quantity asked for.
   * @returns The error.
   */
  static invalidQuantity(item: string, quantity: number): PricingError {
    return new PricingError(
      PricingErrorCode.InvalidQuantity,
      `the quantity ${quantity} of ${item} is not a positive whole number`,
    );
  }

  /**
   * Two prices of the item are equally specific for the attributes of the line.
   * @param item Item asked for.
   * @returns The error.
   */
  static ambiguousPrice(item: string): PricingError {
    return new PricingError(
      PricingErrorCode.AmbiguousPrice,
      `two prices of ${item} apply with the same number of conditions`,
    );
  }

  /**
   * Two prices of one item with the same conditions share a date.
   * @param item Item of both prices.
   * @returns The error.
   */
  static overlappingPrices(item: string): PricingError {
    return new PricingError(
      PricingErrorCode.OverlappingPrices,
      `two prices of ${item} with the same conditions are valid on the same date`,
    );
  }

  /**
   * Two rules of one tax for the same category and jurisdiction share a date.
   * @param tax Tax of both rules.
   * @param category Category of both rules.
   * @returns The error.
   */
  static overlappingTaxRules(tax: string, category: string): PricingError {
    return new PricingError(
      PricingErrorCode.OverlappingTaxRules,
      `two rules of ${tax} for ${category} are valid on the same date`,
    );
  }
}
