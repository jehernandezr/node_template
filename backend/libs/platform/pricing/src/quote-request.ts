import type { Conditions } from './conditions.ts';

/** One line to price: an item of a tax category, a quantity and the attributes its prices and promotions read. */
export interface QuoteLineRequest {
  readonly item: string;
  readonly category: string;
  readonly quantity: number;
  readonly attributes: Conditions;
}

/** What `PriceCalculator.quote` prices. */
export interface QuoteRequest {
  readonly lines: readonly QuoteLineRequest[];
  /** Jurisdiction of the sale, such as the municipality of the venue; null applies only nationwide rules. */
  readonly jurisdiction: string | null;
  readonly at: Date;
  /** Coupon codes the buyer entered. */
  readonly codes: readonly string[];
}
