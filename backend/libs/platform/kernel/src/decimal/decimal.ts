import { InvalidDecimalError } from './invalid-decimal.error.ts';
import { Money } from '../money/money.ts';
import { ValueObject } from '../value-object.ts';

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

/**
 * Exact decimal number: an unscaled `bigint` and a scale, so the value is
 * `unscaled / 10^scale`. For rates, interest, exchange rates, unit prices and tax
 * bases; amounts that are paid stay in `Money`. Every operation that can drop
 * digits takes the target scale and the rounding mode explicitly.
 */
export class Decimal extends ValueObject<{ unscaled: bigint; scale: number }> {
  /** Largest scale accepted, enough for any rate or exchange rate. */
  static readonly MAX_SCALE = 36;

  /** Plain decimal text: optional sign, digits and an optional fraction. No exponent. */
  static readonly TEXT_PATTERN = /^([+-])?(\d+)(?:\.(\d+))?$/;

  private constructor(unscaled: bigint, scale: number) {
    super({ unscaled, scale });
  }

  /**
   * Parses plain decimal text such as `"0.0825"` or `"-12.5"`. The scale is the
   * number of fraction digits written.
   * @param text Decimal text.
   * @returns The decimal.
   * @throws InvalidDecimalError if the text is malformed or has more than `MAX_SCALE` fraction digits.
   */
  static parse(text: string): Decimal {
    const match = Decimal.TEXT_PATTERN.exec(text);
    if (!match) {
      throw new InvalidDecimalError('malformed text');
    }
    const [, sign, whole, fraction = ''] = match;
    const magnitude = BigInt(whole + fraction);
    return Decimal.of(sign === '-' ? -magnitude : magnitude, fraction.length);
  }

  /**
   * Creates a decimal from its unscaled value and scale.
   * @param unscaled Digits without the decimal point.
   * @param scale Number of those digits after the point.
   * @returns The decimal `unscaled / 10^scale`.
   * @throws InvalidDecimalError if the scale is not an integer between 0 and `MAX_SCALE`.
   */
  static of(unscaled: bigint, scale: number): Decimal {
    Decimal.assertScale(scale);
    return new Decimal(unscaled, scale);
  }

  /**
   * Converts a safe integer.
   * @param value Integer.
   * @returns The decimal with scale 0.
   * @throws InvalidDecimalError if the value is not a safe integer.
   */
  static fromInteger(value: number): Decimal {
    if (!Number.isSafeInteger(value)) {
      throw new InvalidDecimalError('not a safe integer');
    }
    return new Decimal(BigInt(value), 0);
  }

  /**
   * Converts an amount to its decimal value in major units, for example 1500 USD
   * cents to `15.00`.
   * @param money Amount.
   * @returns The decimal with `Money.fractionDigitsOf(currency)` as its scale.
   */
  static fromMoney(money: Money): Decimal {
    return new Decimal(
      BigInt(money.amountMinor),
      Money.fractionDigitsOf(money.currency),
    );
  }

  /**
   * Zero with scale 0.
   * @returns The decimal zero.
   */
  static zero(): Decimal {
    return new Decimal(0n, 0);
  }

  /** Digits without the decimal point. */
  get unscaled(): bigint {
    return this.props.unscaled;
  }

  /** Number of fraction digits. */
  get scale(): number {
    return this.props.scale;
  }

  /**
   * Sum, at the larger of the two scales. Exact.
   * @param other Decimal to add.
   * @returns The sum.
   */
  add(other: Decimal): Decimal {
    const scale = Math.max(this.scale, other.scale);
    return new Decimal(this.unscaledAt(scale) + other.unscaledAt(scale), scale);
  }

  /**
   * Difference, at the larger of the two scales. Exact.
   * @param other Decimal to subtract.
   * @returns The difference.
   */
  subtract(other: Decimal): Decimal {
    return this.add(other.negate());
  }

  /**
   * Product, at the sum of the two scales. Exact; round it with `round`.
   * @param other Factor.
   * @returns The product.
   * @throws InvalidDecimalError if the resulting scale exceeds `MAX_SCALE`.
   */
  multiply(other: Decimal): Decimal {
    return Decimal.of(this.unscaled * other.unscaled, this.scale + other.scale);
  }

  /**
   * Quotient at `scale`, rounded with `mode`.
   * @param other Divisor.
   * @param scale Fraction digits of the result.
   * @param mode Rounding of the dropped digits.
   * @returns The quotient.
   * @throws InvalidDecimalError if the divisor is zero or the scale is out of range.
   */
  divide(other: Decimal, scale: number, mode: RoundingMode): Decimal {
    Decimal.assertScale(scale);
    if (other.unscaled === 0n) {
      throw new InvalidDecimalError('division by zero');
    }
    const shift = scale + other.scale - this.scale;
    let numerator = this.unscaled;
    let denominator = other.unscaled;
    if (shift >= 0) {
      numerator *= 10n ** BigInt(shift);
    } else {
      denominator *= 10n ** BigInt(-shift);
    }
    if (denominator < 0n) {
      numerator = -numerator;
      denominator = -denominator;
    }
    return new Decimal(
      Decimal.roundQuotient(numerator, denominator, mode),
      scale,
    );
  }

  /**
   * Changes the scale, rounding with `mode` when digits are dropped.
   * @param scale Fraction digits of the result.
   * @param mode Rounding of the dropped digits.
   * @returns The rounded decimal.
   * @throws InvalidDecimalError if the scale is out of range.
   */
  round(scale: number, mode: RoundingMode): Decimal {
    Decimal.assertScale(scale);
    if (scale >= this.scale) {
      return new Decimal(this.unscaledAt(scale), scale);
    }
    const divisor = 10n ** BigInt(this.scale - scale);
    return new Decimal(
      Decimal.roundQuotient(this.unscaled, divisor, mode),
      scale,
    );
  }

  /**
   * Rounds to `Money.fractionDigitsOf(currency)` digits and returns the amount.
   * @param currency ISO 4217 code.
   * @param mode Rounding of the dropped digits.
   * @returns The amount in minor units.
   * @throws InvalidMoneyError if the currency is invalid or the amount is out of range.
   */
  toMoney(currency: string, mode: RoundingMode): Money {
    const rounded = this.round(Money.fractionDigitsOf(currency), mode);
    return Money.of(Money.minorUnitsOf(rounded.unscaled), currency);
  }

  /**
   * Same value with the opposite sign.
   * @returns The negated decimal.
   */
  negate(): Decimal {
    return new Decimal(-this.unscaled, this.scale);
  }

  /**
   * Absolute value.
   * @returns The decimal without its sign.
   */
  abs(): Decimal {
    return this.unscaled < 0n ? this.negate() : this;
  }

  /**
   * Compares by numeric value, ignoring the scale: `1.5` and `1.50` compare as 0.
   * `equals` instead also compares the scale.
   * @param other Decimal to compare.
   * @returns -1, 0 or 1.
   */
  compareTo(other: Decimal): number {
    const scale = Math.max(this.scale, other.scale);
    const left = this.unscaledAt(scale);
    const right = other.unscaledAt(scale);
    return left === right ? 0 : left < right ? -1 : 1;
  }

  /**
   * Whether the value is zero at any scale.
   * @returns `true` for zero.
   */
  isZero(): boolean {
    return this.unscaled === 0n;
  }

  /**
   * Whether the value is below zero.
   * @returns `true` for a negative value.
   */
  isNegative(): boolean {
    return this.unscaled < 0n;
  }

  /**
   * Plain text with exactly `scale` fraction digits, such as `"-0.050"`.
   * @returns The text, readable back with `parse`.
   */
  override toString(): string {
    const negative = this.unscaled < 0n;
    const digits = (negative ? -this.unscaled : this.unscaled)
      .toString()
      .padStart(this.scale + 1, '0');
    const whole = digits.slice(0, digits.length - this.scale);
    const fraction = digits.slice(digits.length - this.scale);
    const sign = negative ? '-' : '';
    return this.scale === 0 ? sign + whole : `${sign}${whole}.${fraction}`;
  }

  /**
   * Serializes as text, because a JSON number loses digits.
   * @returns The same text as `toString`.
   */
  toJSON(): string {
    return this.toString();
  }

  private unscaledAt(scale: number): bigint {
    return this.unscaled * 10n ** BigInt(scale - this.scale);
  }

  private static assertScale(scale: number): void {
    if (!Number.isInteger(scale) || scale < 0 || scale > Decimal.MAX_SCALE) {
      throw new InvalidDecimalError('scale out of range');
    }
  }

  private static roundQuotient(
    numerator: bigint,
    denominator: bigint,
    mode: RoundingMode,
  ): bigint {
    const quotient = numerator / denominator;
    const remainder = numerator % denominator;
    if (remainder === 0n) {
      return quotient;
    }
    const sign = numerator < 0n ? -1n : 1n;
    const twiceRemainder = (remainder < 0n ? -remainder : remainder) * 2n;
    const awayFromZero = Decimal.roundsAway(
      mode,
      sign,
      twiceRemainder === denominator
        ? 0
        : twiceRemainder > denominator
          ? 1
          : -1,
      quotient % 2n !== 0n,
    );
    return awayFromZero ? quotient + sign : quotient;
  }

  private static roundsAway(
    mode: RoundingMode,
    sign: bigint,
    halfComparison: number,
    quotientIsOdd: boolean,
  ): boolean {
    switch (mode) {
      case RoundingMode.Down:
        return false;
      case RoundingMode.Up:
        return true;
      case RoundingMode.Floor:
        return sign < 0n;
      case RoundingMode.Ceiling:
        return sign > 0n;
      case RoundingMode.HalfUp:
        return halfComparison >= 0;
      case RoundingMode.HalfEven:
        return halfComparison > 0 || (halfComparison === 0 && quotientIsOdd);
    }
  }
}
