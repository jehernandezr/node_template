/** How a value with more digits than the target scale is rounded. */
export enum RoundingMode {
  /** Toward zero: truncates. */
  Down = 'down',
  /** Away from zero. */
  Up = 'up',
  /** Toward negative infinity. */
  Floor = 'floor',
  /** Toward positive infinity. */
  Ceiling = 'ceiling',
  /** To the nearest; a tie goes away from zero. */
  HalfUp = 'half-up',
  /** To the nearest; a tie goes to the even neighbor (banker's rounding). */
  HalfEven = 'half-even',
}
