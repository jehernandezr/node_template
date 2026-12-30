import { Decimal, Money, RoundingMode } from '@platform/kernel';
import { ConditionMatch } from './condition-match.ts';
import { PricingError } from './errors/pricing-error.ts';
import type { PriceList } from './price-list.ts';
import type { LineTax, Quote, QuoteLine, TaxTotal } from './quote.ts';
import { TaxEffect } from './tax-effect.enum.ts';
import type { TaxRule } from './tax-rule.ts';
import type { TaxRuleBook } from './tax-rule-book.ts';
import { ValidityWindow } from './validity-window.ts';
import type { Validity } from './validity.ts';
import type { Conditions } from './conditions.ts';

/** One line to price: an item of a tax category, a quantity and the attributes its prices and promotions read. */
export interface QuoteLineRequest {
  readonly item: string;
  readonly category: string;
  readonly quantity: number;
  readonly attributes: Conditions;
}

/** What `PriceCalculator.quote` prices. */
export interface QuoteRequest {
  readonly lines: readonly QuoteLineRequest[];
  /** Jurisdiction of the sale, such as the municipality of the venue; null applies only nationwide rules. */
  readonly jurisdiction: string | null;
  readonly at: Date;
  /** Coupon codes the buyer entered. */
  readonly codes: readonly string[];
}

/** How a promotion lowers the price of a line. */
export enum DiscountKind {
  /** A fraction of the line: `0.2` takes 20 % off. */
  Percent = 'percent',
  /** A fixed amount off each unit, never below zero. */
  Amount = 'amount',
}

/** A discount on the lines that meet its conditions during its validity window; a promotion with a code is a coupon. */
export interface Promotion extends Validity {
  readonly promotionId: string;
  readonly kind: DiscountKind;
  /** Fraction for `Percent`, amount per unit in the price list currency for `Amount`. */
  readonly value: Decimal;
  /** Items it covers; null covers every item. */
  readonly items: readonly string[] | null;
  readonly conditions: Conditions;
  /** Code the buyer must enter; null applies without one. */
  readonly code: string | null;
  /** Units of the item the line needs, such as 2 for a two-ticket promotion. */
  readonly minimumQuantity: number;
}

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

/** A promotion with the discount it gives a line. */
interface Offer {
  readonly promotion: Promotion;
  readonly discount: Decimal;
}

/** What the bundles took from one line: units, discount and the bundles applied. */
interface BundleShare {
  units: number;
  discount: Decimal;
  readonly bundleIds: string[];
}

/**
 * Prices a sale: the unit price of each line from the price list, then the bundles the lines complete (the one that
 * saves most first, as many times as the lines allow, its saving split across its lines by their listed amounts), then
 * for the units no bundle took the best promotion the line qualifies for (the largest discount, never two), then its
 * taxes. Amounts round half up to the minor unit of the currency
 * per line and tax; with a tax-included price list the base is taken out of the price and any rounding remainder goes
 * to the largest charged tax, so the line still totals its price.
 */
export class PriceCalculator {
  private readonly digits: number;

  /**
   * @param prices Price list of the seller.
   * @param promotions Promotions and coupons of the seller.
   * @param taxes Tax rules of the seller.
   * @param bundles Bundles of the seller.
   */
  constructor(
    private readonly prices: PriceList,
    private readonly promotions: readonly Promotion[],
    private readonly taxes: TaxRuleBook,
    private readonly bundles: readonly Bundle[] = [],
  ) {
    this.digits = Money.fractionDigitsOf(prices.currency);
  }

  /**
   * Prices every line and adds them up.
   * @param request Lines, jurisdiction, date and coupon codes.
   * @returns The quote, in the currency of the price list.
   * @throws PricingError `ITEM_NOT_PRICED` for an item without a price, `INVALID_QUANTITY` for a bad quantity.
   */
  quote(request: QuoteRequest): Quote {
    const units = request.lines.map((line) => this.unitPrice(line, request));
    const shares = this.bundleShares(request, units);
    const lines = request.lines.map((line, index) =>
      this.line(line, request, units[index] ?? Decimal.zero(), shares[index]),
    );
    const taxes = this.taxTotals(lines);
    const sum = (pick: (line: QuoteLine) => Money): Money =>
      Money.sum(lines.map(pick), this.prices.currency);
    const total = sum((line) => line.total);
    const withheld = Money.sum(
      taxes
        .filter((tax) => tax.effect === TaxEffect.Withheld)
        .map((tax) => tax.amount),
      this.prices.currency,
    );
    return {
      currency: this.prices.currency,
      lines,
      subtotal: sum((line) => line.gross),
      discount: sum((line) => line.discount),
      base: sum((line) => line.base),
      taxes,
      total,
      withheld,
      payable: total.subtract(withheld),
    };
  }

  private unitPrice(line: QuoteLineRequest, request: QuoteRequest): Decimal {
    if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
      throw PricingError.invalidQuantity(line.item, line.quantity);
    }
    const unit = this.prices.priceOf(line.item, line.attributes, request.at);
    if (unit === null) {
      throw PricingError.itemNotPriced(line.item, request.at);
    }
    return unit;
  }

  private bundleShares(
    request: QuoteRequest,
    units: readonly Decimal[],
  ): BundleShare[] {
    const shares: BundleShare[] = request.lines.map(() => ({
      units: 0,
      discount: Decimal.zero(),
      bundleIds: [],
    }));
    const candidates = this.bundles
      .filter(
        (bundle) =>
          ValidityWindow.covers(bundle, request.at) &&
          (bundle.code === null || request.codes.includes(bundle.code)),
      )
      .map((bundle) => ({
        bundle,
        saving: this.bundleSaving(bundle, request, units, shares),
      }))
      .filter(
        ({ saving }) =>
          saving !== null && !saving.isZero() && !saving.isNegative(),
      )
      .sort(
        (a, b) =>
          (b.saving ?? Decimal.zero()).compareTo(a.saving ?? Decimal.zero()) ||
          a.bundle.bundleId.localeCompare(b.bundle.bundleId),
      );
    for (const { bundle } of candidates) {
      let applying = true;
      while (applying) {
        applying = this.applyBundle(bundle, request, units, shares);
      }
    }
    return shares;
  }

  private bundleLines(
    bundle: Bundle,
    request: QuoteRequest,
    shares: readonly BundleShare[],
  ): number[] | null {
    const picked = bundle.components.map((component) =>
      request.lines.findIndex(
        (line, index) =>
          line.item === component.item &&
          line.quantity - (shares[index]?.units ?? 0) >= component.quantity,
      ),
    );
    return picked.includes(-1) ? null : picked;
  }

  private bundleSaving(
    bundle: Bundle,
    request: QuoteRequest,
    units: readonly Decimal[],
    shares: readonly BundleShare[],
  ): Decimal | null {
    const lines = this.bundleLines(bundle, request, shares);
    if (lines === null) {
      return null;
    }
    return this.listedParts(bundle, lines, units)
      .reduce((sum, part) => sum.add(part), Decimal.zero())
      .subtract(bundle.price);
  }

  private listedParts(
    bundle: Bundle,
    lines: readonly number[],
    units: readonly Decimal[],
  ): Decimal[] {
    return bundle.components.map((component, index) =>
      (units[lines[index] ?? 0] ?? Decimal.zero()).multiply(
        Decimal.fromInteger(component.quantity),
      ),
    );
  }

  private applyBundle(
    bundle: Bundle,
    request: QuoteRequest,
    units: readonly Decimal[],
    shares: BundleShare[],
  ): boolean {
    const lines = this.bundleLines(bundle, request, shares);
    if (lines === null) {
      return false;
    }
    const parts = this.listedParts(bundle, lines, units);
    const listed = parts.reduce((sum, part) => sum.add(part), Decimal.zero());
    const saving = listed.subtract(bundle.price);
    if (saving.isNegative() || saving.isZero()) {
      return false;
    }
    let left = saving;
    bundle.components.forEach((component, index) => {
      const share = shares[lines[index] ?? 0];
      if (share === undefined) {
        return;
      }
      const portion =
        index === bundle.components.length - 1
          ? left
          : this.round(
              saving
                .multiply(parts[index] ?? Decimal.zero())
                .divide(listed, this.digits + 2, RoundingMode.HalfUp),
            );
      left = left.subtract(portion);
      share.units += component.quantity;
      share.discount = share.discount.add(portion);
      if (!share.bundleIds.includes(bundle.bundleId)) {
        share.bundleIds.push(bundle.bundleId);
      }
    });
    return true;
  }

  private line(
    line: QuoteLineRequest,
    request: QuoteRequest,
    unit: Decimal,
    share: BundleShare | undefined,
  ): QuoteLine {
    const bundled = share?.units ?? 0;
    const bundleDiscount = share?.discount ?? Decimal.zero();
    const gross = unit.multiply(Decimal.fromInteger(line.quantity));
    const loose = line.quantity - bundled;
    const offer =
      loose === 0
        ? null
        : this.bestOffer(
            line,
            loose,
            unit,
            unit.multiply(Decimal.fromInteger(loose)),
            request,
          );
    const discount = bundleDiscount.add(
      offer === null ? Decimal.zero() : offer.discount,
    );
    const net = this.round(gross.subtract(discount));
    const rules = this.taxes.applicable(
      line.category,
      request.jurisdiction,
      unit,
      request.at,
    );
    const { base, taxes } = this.taxesOf(net, rules);
    const total = taxes
      .filter((tax) => tax.effect === TaxEffect.Charged)
      .reduce((sum, tax) => sum.add(tax.amount), this.money(base));
    return {
      item: line.item,
      quantity: line.quantity,
      unitPrice: this.money(unit),
      gross: this.money(gross),
      discount: this.money(discount),
      promotionId: offer === null ? null : offer.promotion.promotionId,
      bundleIds: share?.bundleIds ?? [],
      base: this.money(base),
      taxes,
      total,
    };
  }

  private bestOffer(
    line: QuoteLineRequest,
    quantity: number,
    unit: Decimal,
    gross: Decimal,
    request: QuoteRequest,
  ): Offer | null {
    const offers = this.promotions
      .filter(
        (promotion) =>
          ValidityWindow.covers(promotion, request.at) &&
          (promotion.items === null || promotion.items.includes(line.item)) &&
          ConditionMatch.satisfies(promotion.conditions, line.attributes) &&
          (promotion.code === null || request.codes.includes(promotion.code)) &&
          quantity >= promotion.minimumQuantity,
      )
      .map((promotion) => ({
        promotion,
        discount: this.discountOf(promotion, unit, gross, quantity),
      }))
      .filter((offer) => !offer.discount.isZero())
      .sort(
        (a, b) =>
          b.discount.compareTo(a.discount) ||
          a.promotion.promotionId.localeCompare(b.promotion.promotionId),
      );
    return offers[0] ?? null;
  }

  private discountOf(
    promotion: Promotion,
    unit: Decimal,
    gross: Decimal,
    quantity: number,
  ): Decimal {
    if (promotion.kind === DiscountKind.Percent) {
      const off = this.round(gross.multiply(promotion.value));
      return off.compareTo(gross) > 0 ? gross : off;
    }
    const perUnit =
      promotion.value.compareTo(unit) > 0 ? unit : promotion.value;
    return this.round(perUnit.multiply(Decimal.fromInteger(quantity)));
  }

  private taxesOf(
    net: Decimal,
    rules: readonly TaxRule[],
  ): { base: Decimal; taxes: LineTax[] } {
    const chargedRate = rules
      .filter((rule) => rule.effect === TaxEffect.Charged)
      .reduce((sum, rule) => sum.add(rule.rate), Decimal.zero());
    const base = this.prices.taxIncluded
      ? net.divide(
          Decimal.fromInteger(1).add(chargedRate),
          this.digits,
          RoundingMode.HalfUp,
        )
      : net;
    const amounts = rules.map((rule) => this.round(base.multiply(rule.rate)));
    if (this.prices.taxIncluded) {
      this.absorbRemainder(net, base, rules, amounts);
    }
    return {
      base,
      taxes: rules.map((rule, index) => ({
        tax: rule.tax,
        effect: rule.effect,
        rate: rule.rate,
        base: this.money(base),
        amount: this.money(amounts[index] ?? Decimal.zero()),
      })),
    };
  }

  private absorbRemainder(
    net: Decimal,
    base: Decimal,
    rules: readonly TaxRule[],
    amounts: Decimal[],
  ): void {
    const charged = rules
      .map((rule, index) => ({ rule, index }))
      .filter(({ rule }) => rule.effect === TaxEffect.Charged);
    if (charged.length === 0) {
      return;
    }
    const remainder = charged.reduce(
      (left, { index }) => left.subtract(amounts[index] ?? Decimal.zero()),
      net.subtract(base),
    );
    const largest = charged.reduce((best, entry) =>
      (amounts[entry.index] ?? Decimal.zero()).compareTo(
        amounts[best.index] ?? Decimal.zero(),
      ) > 0
        ? entry
        : best,
    );
    amounts[largest.index] = (amounts[largest.index] ?? Decimal.zero()).add(
      remainder,
    );
  }

  private taxTotals(lines: readonly QuoteLine[]): TaxTotal[] {
    const totals = new Map<string, TaxTotal>();
    for (const tax of lines.flatMap((line) => line.taxes)) {
      const key = `${tax.effect}:${tax.tax}`;
      const sofar = totals.get(key);
      totals.set(
        key,
        sofar === undefined
          ? {
              tax: tax.tax,
              effect: tax.effect,
              base: tax.base,
              amount: tax.amount,
            }
          : {
              ...sofar,
              base: sofar.base.add(tax.base),
              amount: sofar.amount.add(tax.amount),
            },
      );
    }
    return [...totals.values()];
  }

  private round(value: Decimal): Decimal {
    return value.round(this.digits, RoundingMode.HalfUp);
  }

  private money(value: Decimal): Money {
    return value.toMoney(this.prices.currency, RoundingMode.HalfUp);
  }
}
