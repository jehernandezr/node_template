import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { EntrySide } from '../../entry-side.enum.ts';
import { LedgerErrorCode } from '../../errors/ledger-error-code.enum.ts';
import type { JournalEntry } from '../../journal-entry.ts';
import type { LedgerAccount } from '../../ledger-account.ts';
import type { Ledger } from '../../ledger.ts';

/** Creates the adapter under test, with an empty book. */
export type LedgerFactory = () => Ledger | Promise<Ledger>;

/** A small chart in pesos and dollars: cash and receivables grow on the debit side, income on the credit side. */
export class LedgerChart {
  static readonly CASH: LedgerAccount = {
    code: '1105',
    name: 'Cash',
    normalSide: EntrySide.Debit,
    currency: 'COP',
  };
  static readonly RECEIVABLE: LedgerAccount = {
    code: '1305',
    name: 'Receivables',
    normalSide: EntrySide.Debit,
    currency: 'COP',
  };
  static readonly INCOME: LedgerAccount = {
    code: '4135',
    name: 'Sales income',
    normalSide: EntrySide.Credit,
    currency: 'COP',
  };
  static readonly USD_CASH: LedgerAccount = {
    code: '1110',
    name: 'Cash in dollars',
    normalSide: EntrySide.Debit,
    currency: 'USD',
  };

  /**
   * Opens the chart in a book.
   * @param ledger Book to open it in.
   */
  static async open(ledger: Ledger): Promise<void> {
    for (const account of [
      LedgerChart.CASH,
      LedgerChart.RECEIVABLE,
      LedgerChart.INCOME,
      LedgerChart.USD_CASH,
    ]) {
      await ledger.openAccount(account);
    }
  }

  /**
   * A balanced sale on credit: receivables debited and income credited.
   * @param entryId Id of the entry.
   * @param valueDate Day it counts on.
   * @param amountMinor Amount of the sale.
   * @returns The entry.
   */
  static sale(
    entryId: string,
    valueDate: string,
    amountMinor: number,
  ): JournalEntry {
    return {
      entryId,
      valueDate,
      description: 'Sale on credit',
      reference: 'FAC-1',
      lines: [
        {
          accountCode: LedgerChart.RECEIVABLE.code,
          side: EntrySide.Debit,
          amountMinor,
        },
        {
          accountCode: LedgerChart.INCOME.code,
          side: EntrySide.Credit,
          amountMinor,
        },
      ],
    };
  }
}

/** What every `Ledger` satisfies, in memory or in the database. */
export function runLedgerContract(name: string, factory: LedgerFactory): void {
  describe(`${name} (Ledger contract)`, () => {
    const ids = new SequentialIdGenerator();
    const at = new FixedClock().now();
    const book = async (): Promise<Ledger> => {
      const ledger = await factory();
      await LedgerChart.open(ledger);
      return ledger;
    };

    it('opens an account once and refuses the same code with other data', async () => {
      const ledger = await book();

      await ledger.openAccount(LedgerChart.CASH);

      await expect(
        ledger.openAccount({ ...LedgerChart.CASH, currency: 'USD' }),
      ).rejects.toMatchObject({ code: LedgerErrorCode.AccountConflict });
      expect((await ledger.accounts()).map((account) => account.code)).toEqual([
        '1105',
        '1110',
        '1305',
        '4135',
      ]);
    });

    it('posts a balanced entry and keeps the totals of each account by day', async () => {
      const ledger = await book();
      const first = ids.next().toString();

      const posted = await ledger.post(
        LedgerChart.sale(first, '2026-03-10', 50_000),
        at,
      );
      await ledger.post(
        LedgerChart.sale(ids.next().toString(), '2026-03-12', 20_000),
        at,
      );

      expect(posted).toMatchObject({
        entryId: first,
        reversalOf: null,
        reversedBy: null,
        postedAt: at,
      });
      await expect(ledger.find(first)).resolves.toEqual(posted);
      await expect(
        ledger.balance(LedgerChart.INCOME.code, '2026-03-10'),
      ).resolves.toEqual({
        accountCode: '4135',
        currency: 'COP',
        debitMinor: 0,
        creditMinor: 50_000,
        balanceMinor: 50_000,
      });
      await expect(
        ledger.balance(LedgerChart.RECEIVABLE.code, '2026-03-31'),
      ).resolves.toMatchObject({ balanceMinor: 70_000 });
      await expect(
        ledger.movements(
          LedgerChart.RECEIVABLE.code,
          '2026-03-01',
          '2026-03-11',
        ),
      ).resolves.toEqual([
        { day: '2026-03-10', debitMinor: 50_000, creditMinor: 0 },
      ]);
    });

    it('returns the posted entry when the same entry is posted again and refuses other lines under its id', async () => {
      const ledger = await book();
      const entryId = ids.next().toString();
      const entry = LedgerChart.sale(entryId, '2026-03-10', 50_000);

      const posted = await ledger.post(entry, at);

      await expect(ledger.post(entry, at)).resolves.toEqual(posted);
      await expect(
        ledger.post(LedgerChart.sale(entryId, '2026-03-10', 60_000), at),
      ).rejects.toMatchObject({ code: LedgerErrorCode.EntryConflict });
      await expect(
        ledger.balance(LedgerChart.INCOME.code, '2026-12-31'),
      ).resolves.toMatchObject({ balanceMinor: 50_000 });
    });

    it('refuses an unbalanced entry, an unknown account and a currency mixed into another', async () => {
      const ledger = await book();
      const sale = LedgerChart.sale(ids.next().toString(), '2026-03-10', 1_000);
      const debit = {
        accountCode: LedgerChart.RECEIVABLE.code,
        side: EntrySide.Debit,
        amountMinor: 1_000,
      };
      const credit = {
        accountCode: LedgerChart.INCOME.code,
        side: EntrySide.Credit,
        amountMinor: 1_000,
      };

      await expect(
        ledger.post(
          { ...sale, lines: [debit, { ...credit, amountMinor: 999 }] },
          at,
        ),
      ).rejects.toMatchObject({ code: LedgerErrorCode.UnbalancedEntry });
      await expect(
        ledger.post(
          { ...sale, lines: [debit, { ...credit, accountCode: '9999' }] },
          at,
        ),
      ).rejects.toMatchObject({ code: LedgerErrorCode.UnknownAccount });
      await expect(
        ledger.post(
          {
            ...sale,
            lines: [
              debit,
              { ...credit, accountCode: LedgerChart.USD_CASH.code },
            ],
          },
          at,
        ),
      ).rejects.toMatchObject({ code: LedgerErrorCode.UnbalancedEntry });
      await expect(ledger.find(sale.entryId)).resolves.toBeNull();
    });

    it('undoes an entry with a reversal on the opposite sides, once', async () => {
      const ledger = await book();
      const sale = ids.next().toString();
      const reversalId = ids.next().toString();
      await ledger.post(LedgerChart.sale(sale, '2026-03-10', 50_000), at);
      const request = {
        entryId: reversalId,
        valueDate: '2026-03-15',
        description: 'Sale cancelled',
      };

      const reversal = await ledger.reverse(sale, request, at);

      expect(reversal).toMatchObject({
        entryId: reversalId,
        reversalOf: sale,
        reference: 'FAC-1',
        lines: [
          { accountCode: '1305', side: EntrySide.Credit, amountMinor: 50_000 },
          { accountCode: '4135', side: EntrySide.Debit, amountMinor: 50_000 },
        ],
      });
      await expect(ledger.find(sale)).resolves.toMatchObject({
        reversedBy: reversalId,
      });
      await expect(ledger.reverse(sale, request, at)).resolves.toEqual(
        reversal,
      );
      await expect(
        ledger.reverse(
          sale,
          { ...request, entryId: ids.next().toString() },
          at,
        ),
      ).rejects.toMatchObject({ code: LedgerErrorCode.AlreadyReversed });
      await expect(
        ledger.reverse(ids.next().toString(), request, at),
      ).rejects.toMatchObject({ code: LedgerErrorCode.UnknownEntry });
      await expect(
        ledger.balance(LedgerChart.INCOME.code, '2026-03-14'),
      ).resolves.toMatchObject({ balanceMinor: 50_000 });
      await expect(
        ledger.balance(LedgerChart.INCOME.code, '2026-03-31'),
      ).resolves.toMatchObject({
        debitMinor: 50_000,
        creditMinor: 50_000,
        balanceMinor: 0,
      });
    });

    it('takes no entry on a closed day but reverses an entry of a closed period on an open day', async () => {
      const ledger = await book();
      const sale = ids.next().toString();
      await ledger.post(LedgerChart.sale(sale, '2026-03-10', 50_000), at);

      await ledger.closePeriod('2026-03-31');
      await ledger.closePeriod('2026-02-28');

      await expect(ledger.closedThrough()).resolves.toBe('2026-03-31');
      await expect(
        ledger.post(
          LedgerChart.sale(ids.next().toString(), '2026-03-31', 1_000),
          at,
        ),
      ).rejects.toMatchObject({ code: LedgerErrorCode.PeriodClosed });
      await expect(
        ledger.reverse(
          sale,
          {
            entryId: ids.next().toString(),
            valueDate: '2026-04-01',
            description: 'Correction after the close',
          },
          at,
        ),
      ).resolves.toMatchObject({ reversalOf: sale });
    });

    it('balances debits and credits per currency in the trial balance', async () => {
      const ledger = await book();
      await ledger.post(
        LedgerChart.sale(ids.next().toString(), '2026-03-10', 50_000),
        at,
      );
      await ledger.post(
        {
          entryId: ids.next().toString(),
          valueDate: '2026-03-11',
          description: 'Collection',
          reference: null,
          lines: [
            {
              accountCode: LedgerChart.CASH.code,
              side: EntrySide.Debit,
              amountMinor: 30_000,
            },
            {
              accountCode: LedgerChart.RECEIVABLE.code,
              side: EntrySide.Credit,
              amountMinor: 30_000,
            },
          ],
        },
        at,
      );

      const trial = await ledger.trialBalance('2026-03-31');

      expect(trial.map((row) => [row.accountCode, row.balanceMinor])).toEqual([
        ['1105', 30_000],
        ['1110', 0],
        ['1305', 20_000],
        ['4135', 50_000],
      ]);
      expect(trial.reduce((sum, row) => sum + row.debitMinor, 0)).toBe(
        trial.reduce((sum, row) => sum + row.creditMinor, 0),
      );
    });
  });
}
