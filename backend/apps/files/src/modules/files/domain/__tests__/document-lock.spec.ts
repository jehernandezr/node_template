import { RecordClass } from '@contracts/files';
import { DurationMs } from '@platform/kernel';
import { FixedClock } from '@platform/kernel/test-utils';
import { DocumentLock } from '../document-lock.ts';

const NOW = new FixedClock().now();

describe('DocumentLock', () => {
  it('locks for the given days', () => {
    expect(DocumentLock.until({ lockDays: 30 }, NOW)).toEqual(
      new Date(NOW.getTime() + 30 * DurationMs.Day),
    );
  });

  it('locks a kind of record for its legal years, counted in calendar years', () => {
    const books = DocumentLock.until(
      { recordClass: RecordClass.AccountingBook },
      NOW,
    );
    const taxes = DocumentLock.until(
      { recordClass: RecordClass.TaxRecord },
      NOW,
    );

    expect(books.getUTCFullYear()).toBe(NOW.getUTCFullYear() + 10);
    expect(books.getUTCMonth()).toBe(NOW.getUTCMonth());
    expect(books.getUTCDate()).toBe(NOW.getUTCDate());
    expect(taxes.getUTCFullYear()).toBe(NOW.getUTCFullYear() + 6);
  });

  it('ends a lock that starts on 29 February on 1 March', () => {
    const leap = new Date(Date.UTC(2028, 1, 29, 12));

    expect(
      DocumentLock.until({ recordClass: RecordClass.AgreementEvidence }, leap),
    ).toEqual(new Date(Date.UTC(2038, 2, 1, 12)));
  });
});
