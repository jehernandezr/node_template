import type { Decimal } from '@platform/kernel';
import type { Conditions } from './conditions.ts';
import type { DiscountKind } from './discount-kind.enum.ts';
import type { Validity } from './validity.ts';

/** A discount on the lines that meet its conditions during its validity window; a promotion with a code is a coupon. */
export interface Promotion extends Validity {
  readonly promotionId: string;
  readonly kind: DiscountKind;
  /** Fraction for `Percent`, amount per unit in the price list currency for `Amount`. */
  readonly value: Decimal;
  /** Items it covers; null covers every item. */
  readonly items: readonly string[] | null;
  readonly conditions: Conditions;
  /** Code the buyer must enter; null applies without one. */
  readonly code: string | null;
  /** Units of the item the line needs, such as 2 for a two-ticket promotion. */
  readonly minimumQuantity: number;
}
