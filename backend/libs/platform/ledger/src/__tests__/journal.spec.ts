import { FixedClock } from '@platform/kernel/test-utils';
import { EntrySide } from '../entry-side.enum.ts';
import { LedgerErrorCode } from '../errors/ledger-error-code.enum.ts';
import { Journal } from '../journal.ts';
import { LedgerChart } from './utils/index.ts';

const ACCOUNTS = new Map(
  [LedgerChart.CASH, LedgerChart.RECEIVABLE, LedgerChart.INCOME].map(
    (account) => [account.code, account],
  ),
);

describe('Journal', () => {
  const sale = LedgerChart.sale('entry-1', '2026-03-10', 1_000);

  it('accepts a balanced entry on an open day', () => {
    expect(() => Journal.check(sale, ACCOUNTS, '2026-02-28')).not.toThrow();
  });

  it.each([
    ['a malformed value date', { ...sale, valueDate: '2026-13-01' }],
    ['a single line', { ...sale, lines: sale.lines.slice(0, 1) }],
    [
      'a zero amount',
      {
        ...sale,
        lines: sale.lines.map((line) => ({ ...line, amountMinor: 0 })),
      },
    ],
    [
      'a fractional amount',
      {
        ...sale,
        lines: sale.lines.map((line) => ({ ...line, amountMinor: 0.5 })),
      },
    ],
  ])('refuses %s', (_reason, entry) => {
    expect(() => Journal.check(entry, ACCOUNTS, null)).toThrow(
      expect.objectContaining({ code: LedgerErrorCode.InvalidEntry }),
    );
  });

  it('refuses an entry on the last closed day', () => {
    expect(() => Journal.check(sale, ACCOUNTS, '2026-03-10')).toThrow(
      expect.objectContaining({ code: LedgerErrorCode.PeriodClosed }),
    );
  });

  it('measures a balance on the normal side of its account', () => {
    expect(Journal.balance(LedgerChart.CASH, 700, 200).balanceMinor).toBe(500);
    expect(Journal.balance(LedgerChart.INCOME, 700, 200).balanceMinor).toBe(
      -500,
    );
  });

  it('builds a reversal with every line on the other side', () => {
    const reversal = Journal.reversal(
      {
        ...sale,
        reversalOf: null,
        reversedBy: null,
        postedAt: new FixedClock().now(),
      },
      { entryId: 'entry-2', valueDate: '2026-03-11', description: 'Undo' },
    );

    expect(reversal.lines.map((line) => line.side)).toEqual([
      EntrySide.Credit,
      EntrySide.Debit,
    ]);
  });
});
