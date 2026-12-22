/** Stable error codes of `@platform/pricing`. */
export enum PricingErrorCode {
  ItemNotPriced = 'PLATFORM.PRICING.ITEM_NOT_PRICED',
  InvalidQuantity = 'PLATFORM.PRICING.INVALID_QUANTITY',
  AmbiguousPrice = 'PLATFORM.PRICING.AMBIGUOUS_PRICE',
  OverlappingPrices = 'PLATFORM.PRICING.OVERLAPPING_PRICES',
  OverlappingTaxRules = 'PLATFORM.PRICING.OVERLAPPING_TAX_RULES',
}
