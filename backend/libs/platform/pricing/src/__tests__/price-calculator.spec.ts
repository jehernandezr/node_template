import { Decimal, DurationMs, Money } from '@platform/kernel';
import { FixedClock } from '@platform/kernel/test-utils';
import type { Bundle } from '../price-calculator.ts';
import { DiscountKind } from '../price-calculator.ts';
import { PricingErrorCode } from '../errors/pricing-error-code.enum.ts';
import { PriceCalculator } from '../price-calculator.ts';
import type { PriceEntry } from '../price-list.ts';
import { PriceList } from '../price-list.ts';
import type { Promotion } from '../price-calculator.ts';
import type { QuoteRequest } from '../price-calculator.ts';
import { TaxEffect } from '../tax-effect.enum.ts';
import type { TaxRule } from '../tax-rule.ts';
import { TaxRuleBook } from '../tax-rule-book.ts';

const NOW = new FixedClock().now();
const later = (ms: number) => new Date(NOW.getTime() + ms);
const cop = (minor: number) => Money.of(minor, 'COP');

const price = (item: string, amount: string, conditions = {}): PriceEntry => ({
  item,
  conditions,
  amount: Decimal.parse(amount),
  validFrom: NOW,
  validTo: null,
});

const rule = (
  overrides: Partial<TaxRule> & Pick<TaxRule, 'tax' | 'rate'>,
): TaxRule => ({
  effect: TaxEffect.Charged,
  category: 'food',
  jurisdiction: null,
  fromUnitPrice: null,
  validFrom: NOW,
  validTo: null,
  ...overrides,
});

const promotion = (
  overrides: Partial<Promotion> &
    Pick<Promotion, 'promotionId' | 'kind' | 'value'>,
): Promotion => ({
  items: null,
  conditions: {},
  code: null,
  minimumQuantity: 1,
  validFrom: NOW,
  validTo: null,
  ...overrides,
});

const request = (overrides: Partial<QuoteRequest> = {}): QuoteRequest => ({
  lines: [{ item: 'popcorn', category: 'food', quantity: 1, attributes: {} }],
  jurisdiction: null,
  at: NOW,
  codes: [],
  ...overrides,
});

const calculator = (
  entries: readonly PriceEntry[],
  rules: readonly TaxRule[] = [],
  promotions: readonly Promotion[] = [],
  taxIncluded = true,
  bundles: readonly Bundle[] = [],
) =>
  new PriceCalculator(
    new PriceList('COP', taxIncluded, entries),
    promotions,
    new TaxRuleBook(rules),
    bundles,
  );

const combo = (overrides: Partial<Bundle> = {}): Bundle => ({
  bundleId: 'combo',
  components: [
    { item: 'popcorn', quantity: 1 },
    { item: 'ticket', quantity: 1 },
  ],
  price: Decimal.parse('20000'),
  code: null,
  validFrom: NOW,
  validTo: null,
  ...overrides,
});

const comboLines = (popcorn: number) => [
  { item: 'popcorn', category: 'food', quantity: popcorn, attributes: {} },
  { item: 'ticket', category: 'ticket', quantity: 1, attributes: {} },
];

describe('PriceCalculator', () => {
  it('takes the consumption tax out of a tax-included price', () => {
    const quote = calculator(
      [price('popcorn', '10800')],
      [rule({ tax: 'consumption', rate: Decimal.parse('0.08') })],
    ).quote(request());

    expect(quote.lines[0]?.base).toEqual(cop(10_000));
    expect(quote.taxes).toEqual([
      {
        tax: 'consumption',
        effect: TaxEffect.Charged,
        base: cop(10_000),
        amount: cop(800),
      },
    ]);
    expect(quote.total).toEqual(cop(10_800));
    expect(quote.payable).toEqual(cop(10_800));
  });

  it('gives the rounding remainder to the largest charged tax, so the line keeps its price', () => {
    const quote = calculator(
      [price('combo', '1005')],
      [
        rule({ tax: 'vat', rate: Decimal.parse('0.19') }),
        rule({ tax: 'consumption', rate: Decimal.parse('0.08') }),
      ],
    ).quote(
      request({
        lines: [
          { item: 'combo', category: 'food', quantity: 1, attributes: {} },
        ],
      }),
    );

    const line = quote.lines[0];
    expect(line?.base).toEqual(cop(791));
    expect(line?.taxes.map((tax) => tax.amount)).toEqual([cop(151), cop(63)]);
    expect(line?.total).toEqual(cop(1_005));
  });

  it('adds the taxes to a tax-excluded price and keeps the withholdings out of what the buyer pays', () => {
    const quote = calculator(
      [price('audit', '1000000')],
      [
        rule({ tax: 'vat', category: 'services', rate: Decimal.parse('0.19') }),
        rule({
          tax: 'income-withholding',
          category: 'services',
          effect: TaxEffect.Withheld,
          rate: Decimal.parse('0.04'),
        }),
      ],
      [],
      false,
    ).quote(
      request({
        lines: [
          { item: 'audit', category: 'services', quantity: 1, attributes: {} },
        ],
      }),
    );

    expect(quote.base).toEqual(cop(1_000_000));
    expect(quote.total).toEqual(cop(1_190_000));
    expect(quote.withheld).toEqual(cop(40_000));
    expect(quote.payable).toEqual(cop(1_150_000));
  });

  it('picks the most specific price whose conditions the line meets', () => {
    const prices = calculator([
      price('ticket', '15000'),
      price('ticket', '22000', { format: 'imax' }),
      price('ticket', '12000', { format: 'imax', day: 'tuesday' }),
    ]);
    const unit = (attributes: Record<string, string>) =>
      prices.quote(
        request({
          lines: [
            { item: 'ticket', category: 'ticket', quantity: 1, attributes },
          ],
        }),
      ).lines[0]?.unitPrice;

    expect(unit({})).toEqual(cop(15_000));
    expect(unit({ format: 'imax', day: 'friday' })).toEqual(cop(22_000));
    expect(unit({ format: 'imax', day: 'tuesday' })).toEqual(cop(12_000));
  });

  it('applies the price valid on the date of the quote', () => {
    const quote = calculator([
      { ...price('ticket', '15000'), validTo: later(DurationMs.Day) },
      { ...price('ticket', '16000'), validFrom: later(DurationMs.Day) },
    ]);
    const unitAt = (at: Date) =>
      quote.quote(
        request({
          at,
          lines: [
            { item: 'ticket', category: 'ticket', quantity: 1, attributes: {} },
          ],
        }),
      ).lines[0]?.unitPrice;

    expect(unitAt(NOW)).toEqual(cop(15_000));
    expect(unitAt(later(DurationMs.Day))).toEqual(cop(16_000));
  });

  it('charges a tax only from its unit price and prefers the rule of the jurisdiction of the sale', () => {
    const rules = [
      rule({
        tax: 'vat',
        category: 'ticket',
        rate: Decimal.parse('0.19'),
        fromUnitPrice: Decimal.parse('200000'),
      }),
      rule({
        tax: 'vat',
        category: 'ticket',
        jurisdiction: 'san-andres',
        rate: Decimal.parse('0'),
      }),
    ];
    const prices = calculator(
      [price('ticket', '15000'), price('ticket', '238000', { seat: 'suite' })],
      rules,
      [],
      false,
    );
    const taxOf = (
      attributes: Record<string, string>,
      jurisdiction: string | null,
    ) =>
      prices
        .quote(
          request({
            jurisdiction,
            lines: [
              { item: 'ticket', category: 'ticket', quantity: 1, attributes },
            ],
          }),
        )
        .lines[0]?.taxes.map((tax) => tax.amount);

    expect(taxOf({}, null)).toEqual([]);
    expect(taxOf({ seat: 'suite' }, 'bogota')).toEqual([cop(45_220)]);
    expect(taxOf({ seat: 'suite' }, 'san-andres')).toEqual([cop(0)]);
  });

  it('gives each line the promotion with the largest discount', () => {
    const quote = calculator(
      [price('popcorn', '10000')],
      [],
      [
        promotion({
          promotionId: 'b-percent',
          kind: DiscountKind.Percent,
          value: Decimal.parse('0.1'),
        }),
        promotion({
          promotionId: 'a-amount',
          kind: DiscountKind.Amount,
          value: Decimal.parse('1500'),
        }),
      ],
    ).quote(
      request({
        lines: [
          { item: 'popcorn', category: 'food', quantity: 2, attributes: {} },
        ],
      }),
    );

    expect(quote.lines[0]).toMatchObject({
      gross: cop(20_000),
      discount: cop(3_000),
      promotionId: 'a-amount',
      total: cop(17_000),
    });
    expect(quote.subtotal).toEqual(cop(20_000));
    expect(quote.discount).toEqual(cop(3_000));
  });

  it('applies a coupon only with its code and a promotion only from its quantity', () => {
    const prices = calculator(
      [price('ticket', '15000')],
      [],
      [
        promotion({
          promotionId: 'coupon',
          kind: DiscountKind.Percent,
          value: Decimal.parse('0.5'),
          code: 'HALF',
        }),
        promotion({
          promotionId: 'pair',
          kind: DiscountKind.Amount,
          value: Decimal.parse('2000'),
          minimumQuantity: 2,
        }),
      ],
    );
    const promotionOf = (quantity: number, codes: string[]) =>
      prices.quote(
        request({
          codes,
          lines: [
            { item: 'ticket', category: 'ticket', quantity, attributes: {} },
          ],
        }),
      ).lines[0]?.promotionId;

    expect(promotionOf(1, [])).toBeNull();
    expect(promotionOf(2, [])).toBe('pair');
    expect(promotionOf(2, ['HALF'])).toBe('coupon');
  });

  it('never discounts a unit below zero', () => {
    const quote = calculator(
      [price('water', '3000')],
      [],
      [
        promotion({
          promotionId: 'free',
          kind: DiscountKind.Amount,
          value: Decimal.parse('5000'),
        }),
      ],
    ).quote(
      request({
        lines: [
          { item: 'water', category: 'food', quantity: 3, attributes: {} },
        ],
      }),
    );

    expect(quote.lines[0]?.discount).toEqual(cop(9_000));
    expect(quote.total).toEqual(cop(0));
  });

  it('rejects an item without a price and a quantity that is not a positive whole number', () => {
    const prices = calculator([price('popcorn', '10000')]);

    expect(() =>
      prices.quote(
        request({
          lines: [
            { item: 'nachos', category: 'food', quantity: 1, attributes: {} },
          ],
        }),
      ),
    ).toThrow(
      expect.objectContaining({ code: PricingErrorCode.ItemNotPriced }),
    );
    expect(() =>
      prices.quote(
        request({
          lines: [
            {
              item: 'popcorn',
              category: 'food',
              quantity: 1.5,
              attributes: {},
            },
          ],
        }),
      ),
    ).toThrow(
      expect.objectContaining({ code: PricingErrorCode.InvalidQuantity }),
    );
  });

  it('rejects two prices equally specific for a line', () => {
    const prices = calculator([
      price('ticket', '22000', { format: 'imax' }),
      price('ticket', '12000', { day: 'tuesday' }),
    ]);

    expect(() =>
      prices.quote(
        request({
          lines: [
            {
              item: 'ticket',
              category: 'ticket',
              quantity: 1,
              attributes: { format: 'imax', day: 'tuesday' },
            },
          ],
        }),
      ),
    ).toThrow(
      expect.objectContaining({ code: PricingErrorCode.AmbiguousPrice }),
    );
  });

  it('rejects overlapping prices and overlapping tax rules', () => {
    expect(
      () =>
        new PriceList('COP', true, [
          price('ticket', '1'),
          price('ticket', '2'),
        ]),
    ).toThrow(
      expect.objectContaining({ code: PricingErrorCode.OverlappingPrices }),
    );
    expect(
      () =>
        new TaxRuleBook([
          rule({
            tax: 'vat',
            rate: Decimal.parse('0.19'),
            validTo: later(DurationMs.Day),
          }),
          rule({
            tax: 'vat',
            rate: Decimal.parse('0.16'),
            validFrom: later(DurationMs.Hour),
          }),
        ]),
    ).toThrow(
      expect.objectContaining({ code: PricingErrorCode.OverlappingTaxRules }),
    );
    expect(
      () =>
        new TaxRuleBook([
          rule({
            tax: 'vat',
            rate: Decimal.parse('0.19'),
            validTo: later(DurationMs.Day),
          }),
          rule({
            tax: 'vat',
            rate: Decimal.parse('0.16'),
            validFrom: later(DurationMs.Day),
          }),
        ]),
    ).not.toThrow();
  });

  it('splits the saving of a bundle across its lines, so each keeps its own taxes', () => {
    const quote = calculator(
      [price('popcorn', '10000'), price('ticket', '15000')],
      [rule({ tax: 'consumption', rate: Decimal.parse('0.08') })],
      [],
      true,
      [combo()],
    ).quote(request({ lines: comboLines(1) }));

    expect(quote.lines.map((line) => line.discount)).toEqual([
      cop(2_000),
      cop(3_000),
    ]);
    expect(quote.lines.map((line) => line.bundleIds)).toEqual([
      ['combo'],
      ['combo'],
    ]);
    expect(quote.lines[0]?.taxes.map((tax) => tax.amount)).toEqual([cop(593)]);
    expect(quote.total).toEqual(cop(20_000));
  });

  it('gives the units a bundle did not take the best promotion', () => {
    const quote = calculator(
      [price('popcorn', '10000'), price('ticket', '15000')],
      [],
      [
        promotion({
          promotionId: 'tenth',
          kind: DiscountKind.Percent,
          value: Decimal.parse('0.1'),
        }),
      ],
      true,
      [combo()],
    ).quote(request({ lines: comboLines(2) }));

    expect(quote.lines[0]).toMatchObject({
      discount: cop(3_000),
      promotionId: 'tenth',
      bundleIds: ['combo'],
    });
    expect(quote.lines[1]).toMatchObject({
      discount: cop(3_000),
      promotionId: null,
    });
  });

  it('applies a bundle only with its code and only when it saves', () => {
    const prices = (bundle: Bundle) =>
      calculator(
        [price('popcorn', '10000'), price('ticket', '15000')],
        [],
        [],
        true,
        [bundle],
      );

    expect(
      prices(combo({ code: 'COMBO' })).quote(request({ lines: comboLines(1) }))
        .discount,
    ).toEqual(cop(0));
    expect(
      prices(combo({ code: 'COMBO' })).quote(
        request({ lines: comboLines(1), codes: ['COMBO'] }),
      ).discount,
    ).toEqual(cop(5_000));
    expect(
      prices(combo({ price: Decimal.parse('26000') })).quote(
        request({ lines: comboLines(1) }),
      ).discount,
    ).toEqual(cop(0));
  });
});
