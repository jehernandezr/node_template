import { Money } from '../../money/money.ts';
import { Decimal } from '../decimal.ts';
import { InvalidDecimalError } from '../invalid-decimal.error.ts';
import { RoundingMode } from '../rounding-mode.enum.ts';

describe('Decimal', () => {
  it('parses text and prints it back with its scale', () => {
    const rate = Decimal.parse('0.0825');
    expect(rate.unscaled).toBe(825n);
    expect(rate.scale).toBe(4);
    expect(rate.toString()).toBe('0.0825');
    expect(Decimal.parse('-12.50').toString()).toBe('-12.50');
    expect(Decimal.parse('+7').toString()).toBe('7');
    expect(Decimal.of(-5n, 3).toString()).toBe('-0.005');
    expect(JSON.stringify({ rate })).toBe('{"rate":"0.0825"}');
  });

  it.each([['1e5'], ['1.'], ['.5'], [' 1'], ['1,5'], [''], ['--1']])(
    'rejects malformed text %j',
    (text) => {
      expect(() => Decimal.parse(text)).toThrow(InvalidDecimalError);
    },
  );

  it('rejects scales out of range and unsafe integers', () => {
    expect(() => Decimal.of(1n, -1)).toThrow(InvalidDecimalError);
    expect(() => Decimal.of(1n, 1.5)).toThrow(InvalidDecimalError);
    expect(() => Decimal.of(1n, Decimal.MAX_SCALE + 1)).toThrow(
      InvalidDecimalError,
    );
    expect(() => Decimal.parse(`0.${'1'.repeat(37)}`)).toThrow(
      InvalidDecimalError,
    );
    expect(() => Decimal.fromInteger(Number.MAX_SAFE_INTEGER + 1)).toThrow(
      InvalidDecimalError,
    );
  });

  it('adds, subtracts and multiplies exactly', () => {
    const a = Decimal.parse('0.1');
    const b = Decimal.parse('0.2');
    expect(a.add(b).toString()).toBe('0.3');
    expect(Decimal.parse('1.05').subtract(Decimal.parse('2')).toString()).toBe(
      '-0.95',
    );
    expect(
      Decimal.parse('1.5').multiply(Decimal.parse('-0.19')).toString(),
    ).toBe('-0.285');
  });

  it('keeps digits beyond the range of a double', () => {
    const big = Decimal.parse('123456789012345678901234567890.123456789');
    expect(big.add(Decimal.parse('0.000000001')).toString()).toBe(
      '123456789012345678901234567890.123456790',
    );
  });

  it('compares by value and equals by value and scale', () => {
    expect(Decimal.parse('1.5').compareTo(Decimal.parse('1.50'))).toBe(0);
    expect(Decimal.parse('1.5').equals(Decimal.parse('1.50'))).toBe(false);
    expect(Decimal.parse('1.50').equals(Decimal.parse('1.50'))).toBe(true);
    expect(Decimal.parse('-2').compareTo(Decimal.parse('1'))).toBe(-1);
    expect(Decimal.parse('2').compareTo(Decimal.parse('1.999'))).toBe(1);
    expect(Decimal.parse('0.00').isZero()).toBe(true);
    expect(Decimal.parse('-0.01').isNegative()).toBe(true);
    expect(Decimal.parse('-0.01').abs().toString()).toBe('0.01');
    expect(Decimal.zero().toString()).toBe('0');
  });

  it.each([
    ['2.5', RoundingMode.Down, '2'],
    ['2.5', RoundingMode.Up, '3'],
    ['2.5', RoundingMode.Floor, '2'],
    ['2.5', RoundingMode.Ceiling, '3'],
    ['2.5', RoundingMode.HalfUp, '3'],
    ['2.5', RoundingMode.HalfEven, '2'],
    ['3.5', RoundingMode.HalfEven, '4'],
    ['2.51', RoundingMode.HalfEven, '3'],
    ['2.49', RoundingMode.HalfUp, '2'],
    ['-2.5', RoundingMode.Down, '-2'],
    ['-2.5', RoundingMode.Up, '-3'],
    ['-2.5', RoundingMode.Floor, '-3'],
    ['-2.5', RoundingMode.Ceiling, '-2'],
    ['-2.5', RoundingMode.HalfUp, '-3'],
    ['-2.5', RoundingMode.HalfEven, '-2'],
    ['-3.5', RoundingMode.HalfEven, '-4'],
    ['-2.1', RoundingMode.Floor, '-3'],
  ])('rounds %s with %s to %s', (text, mode, expected) => {
    expect(Decimal.parse(text).round(0, mode).toString()).toBe(expected);
  });

  it('widens the scale without rounding', () => {
    expect(Decimal.parse('1.5').round(3, RoundingMode.Down).toString()).toBe(
      '1.500',
    );
  });

  it('divides at the requested scale and rounding', () => {
    const one = Decimal.fromInteger(1);
    const three = Decimal.fromInteger(3);
    expect(one.divide(three, 4, RoundingMode.HalfEven).toString()).toBe(
      '0.3333',
    );
    expect(
      Decimal.fromInteger(2).divide(three, 2, RoundingMode.HalfUp).toString(),
    ).toBe('0.67');
    expect(one.divide(three.negate(), 2, RoundingMode.Floor).toString()).toBe(
      '-0.34',
    );
    expect(
      Decimal.parse('10.00')
        .divide(Decimal.parse('0.004'), 0, RoundingMode.Down)
        .toString(),
    ).toBe('2500');
    expect(() =>
      one.divide(Decimal.parse('0.0'), 2, RoundingMode.Down),
    ).toThrow(InvalidDecimalError);
  });

  it('converts to and from Money with the currency digits', () => {
    expect(Decimal.fromMoney(Money.of(150_000, 'USD')).toString()).toBe(
      '1500.00',
    );
    expect(Decimal.fromMoney(Money.of(150_000, 'COP')).toString()).toBe(
      '150000',
    );
    expect(Decimal.fromMoney(Money.of(1500, 'JPY')).toString()).toBe('1500');
    const base = Decimal.fromMoney(Money.of(1_000_000, 'COP'));
    const vat = base.multiply(Decimal.parse('0.19'));
    expect(vat.toMoney('COP', RoundingMode.HalfUp)).toEqual(
      Money.of(190_000, 'COP'),
    );
    expect(
      Decimal.parse('0.125').toMoney('USD', RoundingMode.HalfEven),
    ).toEqual(Money.of(12, 'USD'));
  });
});
