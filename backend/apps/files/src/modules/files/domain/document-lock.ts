import { RecordClass, RecordRetentionYears } from '@contracts/files';
import { DurationMs } from '@platform/kernel';

/** How long a stored document stays locked: a number of days, or the legal years of its kind of record. */
export class DocumentLock {
  private static readonly YEARS: Readonly<Record<RecordClass, number>> = {
    [RecordClass.AccountingBook]: RecordRetentionYears.accountingBook,
    [RecordClass.AccountingSupport]: RecordRetentionYears.accountingSupport,
    [RecordClass.TaxRecord]: RecordRetentionYears.taxRecord,
    [RecordClass.AgreementEvidence]: RecordRetentionYears.agreementEvidence,
  };

  /**
   * End of the lock of a document stored at `now`. Years are calendar years in UTC, so a ten-year lock ends on the
   * same day and time ten years later, leap days included; a document stored on 29 February ends on 1 March.
   * @param lock Days of lock, or the kind of record.
   * @param now When the document is stored.
   * @returns When the lock ends.
   */
  static until(
    lock: { readonly lockDays: number } | { readonly recordClass: RecordClass },
    now: Date,
  ): Date {
    if ('lockDays' in lock) {
      return new Date(now.getTime() + lock.lockDays * DurationMs.Day);
    }
    const end = new Date(now.getTime());
    end.setUTCFullYear(
      end.getUTCFullYear() + DocumentLock.YEARS[lock.recordClass],
    );
    return end;
  }
}
