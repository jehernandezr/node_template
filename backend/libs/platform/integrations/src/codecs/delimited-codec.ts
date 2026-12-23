import { IntegrationError } from '../errors/integration-error.ts';
import { FieldValues } from './field-values.ts';
import type { FieldSpec, PartnerRecord } from './record-layout.ts';

/** How a delimited file is written. */
export interface DelimitedFormat {
  /** Character between fields, such as `,`, `;`, `|` or a tab. */
  readonly delimiter: string;
  /** Whether the first line names the fields. */
  readonly header: boolean;
}

/**
 * Reads and writes delimited files (CSV and its kin) as RFC 4180 does: a field with the delimiter, a quote or a line
 * break goes between double quotes, a quote inside it is doubled, and lines end in CRLF.
 */
export class DelimitedCodec {
  private static readonly QUOTE = '"';

  /**
   * @param fields Fields of the record, in order.
   * @param format Delimiter and header.
   */
  constructor(
    private readonly fields: readonly FieldSpec[],
    private readonly format: DelimitedFormat,
  ) {}

  /**
   * Writes a file of records, with the header first when the format has one.
   * @param records Records, in order.
   * @returns The file, each line ended in CRLF.
   * @throws IntegrationError `FieldOverflow` if a value is of the wrong type.
   */
  encodeAll(records: readonly PartnerRecord[]): string {
    const rows = records.map((record) =>
      this.fields.map((field) =>
        FieldValues.write(field, record[field.name], false),
      ),
    );
    if (this.format.header) {
      rows.unshift(this.fields.map((field) => field.name));
    }
    return rows
      .map(
        (row) =>
          `${row.map((cell) => this.quoted(cell)).join(this.format.delimiter)}\r\n`,
      )
      .join('');
  }

  /**
   * Reads a file of records.
   * @param text The file.
   * @returns The records, in order.
   * @throws IntegrationError `MalformedRecord` for a header other than the field names, a line with another number of
   * fields, an unclosed quote or a value that does not fit its kind.
   */
  decodeAll(text: string): PartnerRecord[] {
    const rows = this.rows(text);
    let first = 0;
    if (this.format.header) {
      const names = this.fields.map((field) => field.name);
      if (rows[0]?.cells.join('\u0000') !== names.join('\u0000')) {
        throw IntegrationError.malformedRecord(
          1,
          'the header does not name the fields',
        );
      }
      first = 1;
    }
    return rows.slice(first).map((row) => {
      if (row.cells.length !== this.fields.length) {
        throw IntegrationError.malformedRecord(
          row.line,
          `${row.cells.length} fields instead of ${this.fields.length}`,
        );
      }
      const record: Record<string, string | number> = {};
      this.fields.forEach((field, index) => {
        record[field.name] = FieldValues.read(
          field,
          row.cells[index] ?? '',
          false,
          row.line,
        );
      });
      return record;
    });
  }

  private quoted(cell: string): string {
    const quote = DelimitedCodec.QUOTE;
    return cell.includes(this.format.delimiter) || /["\r\n]/.test(cell)
      ? `${quote}${cell.replaceAll(quote, quote + quote)}${quote}`
      : cell;
  }

  private rows(text: string): { line: number; cells: string[] }[] {
    const rows: { line: number; cells: string[] }[] = [];
    const quote = DelimitedCodec.QUOTE;
    let cells: string[] = [];
    let cell = '';
    let quoted = false;
    let line = 1;
    let start = 1;
    let index = 0;
    const endRow = (): void => {
      cells.push(cell);
      rows.push({ line: start, cells });
      cells = [];
      cell = '';
      start = line;
    };
    while (index < text.length) {
      const char = text.charAt(index);
      if (quoted) {
        if (char === quote && text.charAt(index + 1) === quote) {
          cell += quote;
          index += 2;
          continue;
        }
        if (char === quote) {
          quoted = false;
        } else {
          cell += char;
          if (char === '\n') {
            line += 1;
          }
        }
        index += 1;
        continue;
      }
      if (char === quote && cell === '') {
        quoted = true;
      } else if (char === this.format.delimiter) {
        cells.push(cell);
        cell = '';
      } else if (char === '\r' && text.charAt(index + 1) === '\n') {
        line += 1;
        endRow();
        index += 1;
      } else if (char === '\n') {
        line += 1;
        endRow();
      } else {
        cell += char;
      }
      index += 1;
    }
    if (quoted) {
      throw IntegrationError.malformedRecord(start, 'a quote is not closed');
    }
    if (cell !== '' || cells.length > 0) {
      endRow();
    }
    return rows;
  }
}
