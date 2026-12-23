import { IntegrationError } from '../errors/integration-error.ts';
import { FieldValues } from './field-values.ts';
import type { FieldSpec, PartnerRecord } from './record-layout.ts';

/**
 * Reads and writes the fixed-width files banks and clearing houses exchange: each line is one record whose fields sit
 * at fixed positions, in the order of the layout. Lines end in CRLF when written; either ending is read.
 */
export class FixedWidthCodec {
  private readonly width: number;

  /** @param fields Fields of the record, in order. */
  constructor(private readonly fields: readonly FieldSpec[]) {
    this.width = fields.reduce((sum, field) => sum + field.length, 0);
  }

  /**
   * Writes one record as a line without its ending.
   * @param record Values by field name.
   * @returns The line.
   * @throws IntegrationError `FieldOverflow` if a value does not fit its field.
   */
  encode(record: PartnerRecord): string {
    return this.fields
      .map((field) => FieldValues.write(field, record[field.name], true))
      .join('');
  }

  /**
   * Reads one line.
   * @param line Line without its ending.
   * @param number Number of the line, from 1, for the error.
   * @returns The values by field name.
   * @throws IntegrationError `MalformedRecord` if the line has another width or a field does not fit its kind.
   */
  decode(line: string, number = 1): PartnerRecord {
    if (line.length !== this.width) {
      throw IntegrationError.malformedRecord(
        number,
        `${line.length} characters instead of ${this.width}`,
      );
    }
    const record: Record<string, string | number> = {};
    let offset = 0;
    for (const field of this.fields) {
      record[field.name] = FieldValues.read(
        field,
        line.slice(offset, offset + field.length),
        true,
        number,
      );
      offset += field.length;
    }
    return record;
  }

  /**
   * Writes a file of records.
   * @param records Records, in order.
   * @returns The file, each line ended in CRLF.
   */
  encodeAll(records: readonly PartnerRecord[]): string {
    return records.map((record) => `${this.encode(record)}\r\n`).join('');
  }

  /**
   * Reads a file of records; a last empty line is ignored.
   * @param text The file.
   * @returns The records, in order.
   * @throws IntegrationError `MalformedRecord` for the first line that does not follow the layout.
   */
  decodeAll(text: string): PartnerRecord[] {
    const lines = text.split(/\r?\n/);
    if (lines.at(-1) === '') {
      lines.pop();
    }
    return lines.map((line, index) => this.decode(line, index + 1));
  }
}
