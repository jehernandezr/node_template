/** Dates between which a price, promotion or tax rule applies: from `validFrom` inclusive to `validTo` exclusive, or open-ended when `validTo` is null. */
export interface Validity {
  readonly validFrom: Date;
  readonly validTo: Date | null;
}
