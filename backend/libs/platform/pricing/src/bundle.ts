import type { Decimal } from '@platform/kernel';
import type { Validity } from './validity.ts';

/** One item of a bundle and how many units of it the bundle takes. */
export interface BundleComponent {
  readonly item: string;
  readonly quantity: number;
}

/** Items sold together at one price, such as a combo of popcorn and a soda; with a code only that code unlocks it. */
export interface Bundle extends Validity {
  readonly bundleId: string;
  readonly components: readonly BundleComponent[];
  /** Price of one bundle, in the price list currency and on the same tax footing as the list. */
  readonly price: Decimal;
  readonly code: string | null;
}
