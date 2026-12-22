/** How a promotion lowers the price of a line. */
export enum DiscountKind {
  /** A fraction of the line: `0.2` takes 20 % off. */
  Percent = 'percent',
  /** A fixed amount off each unit, never below zero. */
  Amount = 'amount',
}
