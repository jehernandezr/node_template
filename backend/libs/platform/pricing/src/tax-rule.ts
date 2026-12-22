import type { Decimal } from '@platform/kernel';
import type { TaxEffect } from './tax-effect.enum.ts';
import type { Validity } from './validity.ts';

/**
 * Rate of one tax for one item category, in one jurisdiction or nationwide, during a validity window. The application
 * names its taxes (`vat`, `consumption`, `ica`, `vat-withholding`) and its categories and jurisdictions.
 */
export interface TaxRule extends Validity {
  readonly tax: string;
  readonly effect: TaxEffect;
  readonly category: string;
  /** Jurisdiction code, such as a municipality; null applies everywhere unless a rule of that jurisdiction exists. */
  readonly jurisdiction: string | null;
  /** Rate as a fraction: `0.19` for 19 %. */
  readonly rate: Decimal;
  /** Listed unit price from which the rule applies; null applies at any price. */
  readonly fromUnitPrice: Decimal | null;
}
