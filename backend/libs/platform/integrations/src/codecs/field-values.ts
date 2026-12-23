import { IntegrationError } from '../errors/integration-error.ts';
import { FieldKind } from './field-kind.enum.ts';
import type { FieldSpec } from './record-layout.ts';

/** Turns a field value into its text on the wire and back, for fixed-width and delimited records. Pure utility. */
export class FieldValues {
  private static readonly DAY =
    /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
  private static readonly WIRE_DAY =
    /^(\d{4})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])$/;

  /**
   * The text of a value on the wire.
   * @param spec Field it goes in.
   * @param value Value of the record.
   * @param fixed Whether the record is fixed-width, which pads the text to the field length.
   * @returns The text.
   * @throws IntegrationError `FieldOverflow` if the value is of the wrong type or does not fit.
   */
  static write(
    spec: FieldSpec,
    value: string | number | undefined,
    fixed: boolean,
  ): string {
    const text = FieldValues.text(spec, value, fixed);
    if (!fixed) {
      return text;
    }
    if (text.length > spec.length) {
      throw IntegrationError.fieldOverflow(
        spec.name,
        `${text.length} characters in ${spec.length}`,
      );
    }
    return spec.kind === FieldKind.Text
      ? text.padEnd(spec.length, ' ')
      : text.padStart(spec.length, '0');
  }

  /**
   * The value of a field read from the wire.
   * @param spec Field read.
   * @param text Its text, as cut from a fixed-width line or split from a delimited one.
   * @param fixed Whether the record is fixed-width.
   * @param line Number of the line, from 1, for the error.
   * @returns The value.
   * @throws IntegrationError `MalformedRecord` if the text does not fit the kind of the field.
   */
  static read(
    spec: FieldSpec,
    text: string,
    fixed: boolean,
    line: number,
  ): string | number {
    const malformed = (): IntegrationError =>
      IntegrationError.malformedRecord(
        line,
        `field ${spec.name} is not a ${spec.kind}`,
      );
    switch (spec.kind) {
      case FieldKind.Text:
        return fixed ? text.trimEnd() : text;
      case FieldKind.Digits:
        if (!/^\d+$/.test(text)) {
          throw malformed();
        }
        return FieldValues.safe(Number(text), malformed);
      case FieldKind.Amount: {
        const match = fixed
          ? /^(\d+)([+-])$/.exec(text)
          : /^(-?)(\d+)$/.exec(text);
        if (match === null) {
          throw malformed();
        }
        const [digits, sign] = fixed
          ? [match[1], match[2]]
          : [match[2], match[1]];
        const amount = FieldValues.safe(Number(digits), malformed);
        return sign === '-' ? -amount : amount;
      }
      case FieldKind.Date: {
        const match = FieldValues.WIRE_DAY.exec(text);
        if (match === null) {
          throw malformed();
        }
        return `${match[1]}-${match[2]}-${match[3]}`;
      }
    }
  }

  private static text(
    spec: FieldSpec,
    value: string | number | undefined,
    fixed: boolean,
  ): string {
    const wrong = (expected: string): IntegrationError =>
      IntegrationError.fieldOverflow(spec.name, `expects ${expected}`);
    switch (spec.kind) {
      case FieldKind.Text:
        if (typeof value !== 'string' || (fixed && /[\r\n]/.test(value))) {
          throw wrong(fixed ? 'text on one line' : 'text');
        }
        return value;
      case FieldKind.Digits:
        if (
          typeof value !== 'number' ||
          !Number.isSafeInteger(value) ||
          value < 0
        ) {
          throw wrong('a non-negative whole number');
        }
        return String(value);
      case FieldKind.Amount:
        if (typeof value !== 'number' || !Number.isSafeInteger(value)) {
          throw wrong('a whole amount in minor units');
        }
        if (!fixed) {
          return String(value);
        }
        return `${String(Math.abs(value)).padStart(spec.length - 1, '0')}${value < 0 ? '-' : '+'}`;
      case FieldKind.Date: {
        const match =
          typeof value === 'string' ? FieldValues.DAY.exec(value) : null;
        if (match === null) {
          throw wrong('a day as YYYY-MM-DD');
        }
        return `${match[1]}${match[2]}${match[3]}`;
      }
    }
  }

  private static safe(
    value: number,
    malformed: () => IntegrationError,
  ): number {
    if (!Number.isSafeInteger(value)) {
      throw malformed();
    }
    return value;
  }
}
