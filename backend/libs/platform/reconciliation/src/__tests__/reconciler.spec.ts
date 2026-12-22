import { Decimal, DurationMs } from '@platform/kernel';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { ReconciliationErrorCode } from '../errors/reconciliation-error-code.enum.ts';
import { MatchKind } from '../match-kind.enum.ts';
import type { MatchRule } from '../match-rule.ts';
import { MovementSide } from '../movement-side.enum.ts';
import type { Movement } from '../movement.ts';
import { Reconciler } from '../reconciler.ts';

const ids = new SequentialIdGenerator();
const DAY_ZERO = new FixedClock().now();
const onDay = (day: number) =>
  new Date(DAY_ZERO.getTime() + day * DurationMs.Day);

const movement = (
  amount: string,
  overrides: Partial<Movement> = {},
): Movement => ({
  movementId: ids.next().toString(),
  amount: Decimal.parse(amount),
  currency: 'COP',
  date: DAY_ZERO,
  reference: null,
  counterparty: null,
  ...overrides,
});

const rule = (overrides: Partial<MatchRule> = {}): MatchRule => ({
  ruleId: 'exact',
  kind: MatchKind.OneToOne,
  many: MovementSide.Internal,
  amountTolerance: Decimal.zero(),
  dateWindowDays: 0,
  sameReference: true,
  sameCounterparty: false,
  ...overrides,
});

describe('Reconciler', () => {
  it('pairs movements with the same amount and reference', () => {
    const paidA = movement('100', { reference: 'A' });
    const paidB = movement('50', { reference: 'B' });
    const statementB = movement('50', { reference: 'B' });
    const statementA = movement('100', { reference: 'A' });

    const result = new Reconciler([rule()]).reconcile(
      [paidA, paidB],
      [statementB, statementA],
    );

    expect(
      result.matches.map((match) => [match.internalIds, match.externalIds]),
    ).toEqual(
      expect.arrayContaining([
        [[paidA.movementId], [statementA.movementId]],
        [[paidB.movementId], [statementB.movementId]],
      ]),
    );
    expect(result.matches.every((match) => match.difference.isZero())).toBe(
      true,
    );
    expect(result.unmatchedInternal).toEqual([]);
    expect(result.unmatchedExternal).toEqual([]);
  });

  it('accepts a difference within the tolerance and dates within the window, and leaves the rest as exceptions', () => {
    const tolerant = rule({
      ruleId: 'bank-fee',
      amountTolerance: Decimal.parse('50'),
      dateWindowDays: 2,
      sameReference: false,
    });
    const sent = movement('100000');
    const late = movement('70000');
    const deposit = movement('99990', { date: onDay(1) });
    const tooLate = movement('70000', { date: onDay(3) });

    const result = new Reconciler([tolerant]).reconcile(
      [sent, late],
      [deposit, tooLate],
    );

    expect(result.matches).toHaveLength(1);
    expect(result.matches[0]?.difference).toEqual(Decimal.parse('-10'));
    expect(result.unmatchedInternal).toEqual([late]);
    expect(result.unmatchedExternal).toEqual([tooLate]);
  });

  it('pairs an external movement with the internal one closest in amount', () => {
    const far = movement('100');
    const near = movement('103');
    const statement = movement('102');

    const result = new Reconciler([
      rule({ amountTolerance: Decimal.parse('5'), sameReference: false }),
    ]).reconcile([far, near], [statement]);

    expect(result.matches[0]?.internalIds).toEqual([near.movementId]);
    expect(result.unmatchedInternal).toEqual([far]);
  });

  it('joins the payments of a settlement batch with the one deposit that pays them, net of fees', () => {
    const batch = { reference: 'batch-7', counterparty: 'gateway' };
    const payments = [
      movement('100', batch),
      movement('120', batch),
      movement('80', batch),
    ];
    const other = movement('40', {
      reference: 'batch-8',
      counterparty: 'gateway',
    });
    const deposit = movement('295', { ...batch, date: onDay(1) });

    const result = new Reconciler([
      rule({
        ruleId: 'settlement',
        kind: MatchKind.ManyToOne,
        many: MovementSide.Internal,
        amountTolerance: Decimal.parse('10'),
        dateWindowDays: 2,
      }),
    ]).reconcile([...payments, other], [deposit]);

    expect(result.matches).toEqual([
      {
        ruleId: 'settlement',
        internalIds: payments.map((payment) => payment.movementId),
        externalIds: [deposit.movementId],
        difference: Decimal.parse('-5'),
      },
    ]);
    expect(result.unmatchedInternal).toEqual([other]);
  });

  it('lets the first rule claim its movements before a looser one runs', () => {
    const payment = movement('100', { reference: 'A' });
    const statement = movement('100', { reference: 'A' });
    const stray = movement('100');

    const result = new Reconciler([
      rule(),
      rule({
        ruleId: 'loose',
        amountTolerance: Decimal.parse('1'),
        sameReference: false,
      }),
    ]).reconcile([payment], [stray, statement]);

    expect(result.matches.map((match) => match.ruleId)).toEqual(['exact']);
    expect(result.unmatchedExternal).toEqual([stray]);
  });

  it('never pairs movements in different currencies', () => {
    const result = new Reconciler([rule({ sameReference: false })]).reconcile(
      [movement('100')],
      [movement('100', { currency: 'USD' })],
    );

    expect(result.matches).toEqual([]);
  });

  it('rejects a grouping rule without a key and a repeated movement', () => {
    expect(
      () =>
        new Reconciler([
          rule({
            kind: MatchKind.ManyToOne,
            sameReference: false,
            sameCounterparty: false,
          }),
        ]),
    ).toThrow(
      expect.objectContaining({
        code: ReconciliationErrorCode.GroupingWithoutKey,
      }),
    );
    const twice = movement('1');
    expect(() =>
      new Reconciler([rule()]).reconcile([twice, twice], []),
    ).toThrow(
      expect.objectContaining({
        code: ReconciliationErrorCode.DuplicateMovement,
      }),
    );
  });
});
