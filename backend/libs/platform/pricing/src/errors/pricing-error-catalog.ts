import { defineErrorCatalog, ErrorSpecs } from '@contracts/platform';
import { PricingErrorCode } from './pricing-error-code.enum.ts';

/** Catalog of the `@platform/pricing` codes: an unpriced item and a bad quantity reach the client, the rest are configuration faults. */
export const pricingErrorCatalog = defineErrorCatalog(PricingErrorCode, {
  [PricingErrorCode.ItemNotPriced]: ErrorSpecs.pub(
    422,
    false,
    'No price of the price list applies to the item on that date with those attributes.',
  ),
  [PricingErrorCode.InvalidQuantity]: ErrorSpecs.pub(
    400,
    false,
    'The quantity of a line is not a positive whole number.',
  ),
  [PricingErrorCode.AmbiguousPrice]: ErrorSpecs.internal(
    500,
    false,
    'Two prices of the price list apply to the item with the same number of conditions.',
  ),
  [PricingErrorCode.OverlappingPrices]: ErrorSpecs.internal(
    500,
    false,
    'Two prices of one item with the same conditions are valid on the same date.',
  ),
  [PricingErrorCode.OverlappingTaxRules]: ErrorSpecs.internal(
    500,
    false,
    'Two rules of one tax for the same category and jurisdiction are valid on the same date.',
  ),
});
