import { RegulatoryReportsError } from './errors/regulatory-reports-error.ts';
import { ReportFieldKind } from './report-field-kind.enum.ts';
import type {
  FixedWidthField,
  ReportFile,
  ReportRow,
  UiafFormatDefinition,
  UiafSubmission,
} from './report-types.ts';

/**
 * Generates the fixed-width text file of a UIAF report for SIREL: a type 1 header with the entity code, the cutoff
 * date and the number of transactions, one type 2 record per row numbered from 1, and a type 3 trailer with the
 * count again, every record padded to the annex length, lines ended in CRLF and the text in Windows-1252 (ANSI),
 * which matches Latin-1 for the characters accepted. Numbers are right aligned with zeros, texts left aligned with
 * spaces, and an empty optional field is left blank. A month without transactions is a header and a trailer with a
 * zero count; SIREL also takes the absence report on its own form.
 */
export class UiafFlatReport {
  static readonly CONTENT_TYPE = 'text/plain; charset=windows-1252';
  private static readonly CONSECUTIVE = 10;
  private static readonly DATE = /^\d{4}-\d{2}-\d{2}$/;
  private static readonly DECIMAL = /^\d+(\.\d{1,2})?$/;
  private static readonly DIGITS = /^\d+$/;
  private static readonly ENTITY = /^[A-Za-z0-9]{1,9}$/;
  private static readonly FILL = 'X';

  /**
   * Generates the file of a month.
   * @param definition The report.
   * @param submission The entity code and the last day of the month.
   * @param rows The transactions; none for a month without them.
   * @returns The file, named `<entity code>_<cutoff>.txt`.
   * @throws RegulatoryReportsError `INVALID_SUBMISSION`, `INVALID_ROW`.
   */
  static render(
    definition: UiafFormatDefinition,
    submission: UiafSubmission,
    rows: readonly ReportRow[],
  ): ReportFile {
    UiafFlatReport.checkSubmission(definition, submission, rows.length);
    const count = UiafFlatReport.number(String(rows.length), 10);
    const entity = submission.entityCode.padEnd(9, ' ');
    const lines = [
      UiafFlatReport.pad(
        definition,
        `${UiafFlatReport.number('0', 10)}${entity}${submission.cutoff}${count}`,
      ),
      ...rows.map((row, index) =>
        UiafFlatReport.recordOf(definition, row, index + 1),
      ),
      UiafFlatReport.pad(
        definition,
        `${UiafFlatReport.number('0', 10)}${entity}${count}`,
      ),
    ];
    return {
      fileName: `${submission.entityCode}_${submission.cutoff.replaceAll('-', '')}.txt`,
      contentType: UiafFlatReport.CONTENT_TYPE,
      content: Buffer.from(`${lines.join('\r\n')}\r\n`, 'latin1'),
      records: rows.length,
    };
  }

  private static checkSubmission(
    definition: UiafFormatDefinition,
    submission: UiafSubmission,
    rowCount: number,
  ): void {
    if (!UiafFlatReport.ENTITY.test(submission.entityCode)) {
      throw RegulatoryReportsError.invalidSubmission(
        'the entity code is the up to 9 letters and digits the UIAF assigned',
      );
    }
    if (!UiafFlatReport.isMonthEnd(submission.cutoff)) {
      throw RegulatoryReportsError.invalidSubmission(
        'the cutoff is the last day of a month, as YYYY-MM-DD',
      );
    }
    if (String(rowCount).length > UiafFlatReport.CONSECUTIVE) {
      throw RegulatoryReportsError.invalidSubmission(
        `${definition.name} takes up to ${'9'.repeat(UiafFlatReport.CONSECUTIVE)} records`,
      );
    }
  }

  private static recordOf(
    definition: UiafFormatDefinition,
    row: ReportRow,
    position: number,
  ): string {
    const known = new Set(definition.fields.map((field) => field.name));
    const unknown = Object.keys(row).filter((name) => !known.has(name));
    if (unknown.length > 0) {
      throw RegulatoryReportsError.invalidRow(
        position,
        `unknown fields ${unknown.join(', ')}`,
      );
    }
    const parts = definition.fields.map((field) =>
      UiafFlatReport.valueOf(field, row[field.name] ?? null, position),
    );
    return UiafFlatReport.pad(
      definition,
      `${UiafFlatReport.number(String(position), UiafFlatReport.CONSECUTIVE)}${parts.join('')}`,
    );
  }

  private static valueOf(
    field: FixedWidthField,
    raw: string | number | null,
    position: number,
  ): string {
    const width = field.end - field.start + 1;
    const value = raw === null ? '' : String(raw).trim();
    if (value === '') {
      if (field.required) {
        throw RegulatoryReportsError.invalidRow(
          position,
          `${field.name} is required`,
        );
      }
      return ' '.repeat(width);
    }
    const fail = (rule: string): never => {
      throw RegulatoryReportsError.invalidRow(
        position,
        `${field.name} is ${rule}`,
      );
    };
    switch (field.kind) {
      case ReportFieldKind.Text:
        if (value.length > width || /[^\x20-\x7e\xa0-\xff]/.test(value)) {
          fail(`Latin-1 text of up to ${width} characters`);
        }
        return value.padEnd(width, ' ');
      case ReportFieldKind.Date:
        if (!UiafFlatReport.isDate(value)) {
          fail('a YYYY-MM-DD date');
        }
        return value;
      case ReportFieldKind.Decimal: {
        const fixed = UiafFlatReport.DECIMAL.test(value)
          ? UiafFlatReport.twoDecimals(value)
          : '';
        if (fixed === '' || fixed.length > width) {
          fail(`up to ${width - 3} digits with up to 2 decimals after a point`);
        }
        return UiafFlatReport.number(fixed, width);
      }
      default:
        if (!UiafFlatReport.DIGITS.test(value) || value.length > width) {
          fail(`up to ${width} digits`);
        }
        return UiafFlatReport.number(value, width);
    }
  }

  private static twoDecimals(value: string): string {
    const [whole = '0', cents = ''] = value.split('.');
    return `${BigInt(whole).toString()}.${cents.padEnd(2, '0')}`;
  }

  private static number(value: string, width: number): string {
    return value.padStart(width, '0');
  }

  private static pad(definition: UiafFormatDefinition, record: string): string {
    return record.padEnd(definition.recordLength, UiafFlatReport.FILL);
  }

  private static isDate(value: string): boolean {
    if (!UiafFlatReport.DATE.test(value)) {
      return false;
    }
    const parsed = new Date(`${value}T00:00:00Z`);
    return (
      !Number.isNaN(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    );
  }

  private static isMonthEnd(value: string): boolean {
    if (!UiafFlatReport.isDate(value)) {
      return false;
    }
    const next = new Date(`${value}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    return next.getUTCDate() === 1;
  }
}
