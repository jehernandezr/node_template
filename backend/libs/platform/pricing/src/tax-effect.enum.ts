/** What a tax does to the amount of a sale. */
export enum TaxEffect {
  /** Added to the price the buyer pays, such as VAT or the consumption tax. */
  Charged = 'charged',
  /** Kept by the buyer from what it pays and paid to the authority in the seller's name, such as a withholding. */
  Withheld = 'withheld',
}
