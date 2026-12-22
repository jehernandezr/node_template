import type { Decimal } from '@platform/kernel';
import type { Conditions } from './conditions.ts';
import type { Validity } from './validity.ts';

/** Unit price of an item for the lines that meet its conditions, during a validity window. */
export interface PriceEntry extends Validity {
  readonly item: string;
  readonly conditions: Conditions;
  readonly amount: Decimal;
}
