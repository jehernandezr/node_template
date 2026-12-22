import type { Decimal, Money } from '@platform/kernel';
import type { TaxEffect } from './tax-effect.enum.ts';

/** One tax of a quoted line. */
export interface LineTax {
  readonly tax: string;
  readonly effect: TaxEffect;
  readonly rate: Decimal;
  readonly base: Money;
  readonly amount: Money;
}

/** A priced line. `total` is `base` plus its charged taxes; with a tax-included price list it equals `gross - discount`. */
export interface QuoteLine {
  readonly item: string;
  readonly quantity: number;
  readonly unitPrice: Money;
  readonly gross: Money;
  readonly discount: Money;
  /** Promotion of the units no bundle took. */
  readonly promotionId: string | null;
  /** Bundles that took units of the line; `discount` includes their share of each saving. */
  readonly bundleIds: readonly string[];
  readonly base: Money;
  readonly taxes: readonly LineTax[];
  readonly total: Money;
}

/** The sum of one tax over every line. */
export interface TaxTotal {
  readonly tax: string;
  readonly effect: TaxEffect;
  readonly base: Money;
  readonly amount: Money;
}

/** A priced sale: `payable` is what the buyer hands over once it keeps the withheld taxes. */
export interface Quote {
  readonly currency: string;
  readonly lines: readonly QuoteLine[];
  readonly subtotal: Money;
  readonly discount: Money;
  readonly base: Money;
  readonly taxes: readonly TaxTotal[];
  readonly total: Money;
  readonly withheld: Money;
  readonly payable: Money;
}
