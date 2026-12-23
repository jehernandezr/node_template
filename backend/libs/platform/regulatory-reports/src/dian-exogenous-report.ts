import { RegulatoryReportsError } from './errors/regulatory-reports-error.ts';
import { ReportFieldKind } from './report-field-kind.enum.ts';
import type {
  DianFormatDefinition,
  DianSubmission,
  ReportField,
  ReportFile,
  ReportRow,
} from './report-types.ts';

/**
 * Generates the XML files of a DIAN exogenous information format from rows of data, in the version the definition
 * describes: an ISO-8859-1 document with the `Cab` header and one element per row, split into files of the format's
 * maximum records, each named `Dmuisca_<concept><format><version><year><number>.xml` with consecutive numbers. The
 * sending year and time are those of Bogota. Every row is checked against the definition first, so no file is
 * produced that the portal would reject.
 */
export class DianExogenousReport {
  static readonly CONTENT_TYPE = 'application/xml';
  private static readonly DATE = /^\d{4}-\d{2}-\d{2}$/;
  private static readonly DIGITS = /^\d+$/;
  private static readonly MAX_NUMBER = 99_999_999;
  private static readonly TIME_ZONE = 'America/Bogota';

  /**
   * Generates the files of a submission.
   * @param definition The version of the format.
   * @param submission The first consecutive number, the sending time and the reported period.
   * @param rows The rows, at least one.
   * @returns The files, in order; the submission numbers that follow the first are taken by the next files.
   * @throws RegulatoryReportsError `INVALID_SUBMISSION`, `INVALID_ROW`.
   */
  static render(
    definition: DianFormatDefinition,
    submission: DianSubmission,
    rows: readonly ReportRow[],
  ): readonly ReportFile[] {
    DianExogenousReport.checkSubmission(definition, submission, rows.length);
    const values = rows.map((row, index) =>
      DianExogenousReport.valuesOf(definition, row, index + 1),
    );
    DianExogenousReport.checkKeys(definition, values);
    const files: ReportFile[] = [];
    for (
      let start = 0, number = submission.number;
      start < values.length;
      start += definition.maxRecords, number += 1
    ) {
      const chunk = values.slice(start, start + definition.maxRecords);
      const xml = DianExogenousReport.documentOf(
        definition,
        submission,
        number,
        chunk,
      );
      files.push({
        fileName: DianExogenousReport.fileNameOf(
          definition,
          submission,
          number,
        ),
        contentType: DianExogenousReport.CONTENT_TYPE,
        content: Buffer.from(xml, 'latin1'),
        records: chunk.length,
      });
    }
    return files;
  }

  private static checkSubmission(
    definition: DianFormatDefinition,
    submission: DianSubmission,
    rowCount: number,
  ): void {
    const files = Math.ceil(rowCount / definition.maxRecords);
    if (
      !Number.isInteger(submission.number) ||
      submission.number < 1 ||
      submission.number + files - 1 > DianExogenousReport.MAX_NUMBER
    ) {
      throw RegulatoryReportsError.invalidSubmission(
        `the numbers of the files are 1 to ${DianExogenousReport.MAX_NUMBER}`,
      );
    }
    if (
      !DianExogenousReport.DATE.test(submission.periodStart) ||
      !DianExogenousReport.DATE.test(submission.periodEnd) ||
      submission.periodStart > submission.periodEnd
    ) {
      throw RegulatoryReportsError.invalidSubmission(
        'the period is two YYYY-MM-DD dates in order',
      );
    }
    const year = Number(submission.periodStart.slice(0, 4));
    if (
      year < definition.firstYear ||
      (definition.lastYear !== null && year > definition.lastYear)
    ) {
      throw RegulatoryReportsError.invalidSubmission(
        `version ${definition.version} of format ${definition.format} does not cover ${year}`,
      );
    }
    if (rowCount === 0) {
      throw RegulatoryReportsError.invalidSubmission('a report has rows');
    }
  }

  private static valuesOf(
    definition: DianFormatDefinition,
    row: ReportRow,
    position: number,
  ): ReadonlyMap<string, string> {
    const known = new Set(definition.fields.map((field) => field.name));
    const unknown = Object.keys(row).filter((name) => !known.has(name));
    if (unknown.length > 0) {
      throw RegulatoryReportsError.invalidRow(
        position,
        `unknown fields ${unknown.join(', ')}`,
      );
    }
    const values = new Map<string, string>();
    for (const field of definition.fields) {
      const value = DianExogenousReport.valueOf(
        field,
        row[field.name] ?? null,
        position,
      );
      if (value !== null) {
        values.set(field.name, value);
      }
    }
    return values;
  }

  private static valueOf(
    field: ReportField,
    raw: string | number | null,
    position: number,
  ): string | null {
    if (raw === null || raw === '') {
      if (field.kind === ReportFieldKind.Amount) {
        return '0';
      }
      if (field.required) {
        throw RegulatoryReportsError.invalidRow(
          position,
          `${field.name} is required`,
        );
      }
      return null;
    }
    const value = typeof raw === 'number' ? String(raw) : raw.trim();
    if (field.kind === ReportFieldKind.Text) {
      const minLength = field.minLength ?? 0;
      if (
        value.length > field.maxLength ||
        value.length < minLength ||
        /[^ -ÿ]/.test(value)
      ) {
        throw RegulatoryReportsError.invalidRow(
          position,
          `${field.name} is Latin-1 text of ${minLength} to ${field.maxLength} characters`,
        );
      }
      return value;
    }
    if (
      !DianExogenousReport.DIGITS.test(value) ||
      value.length > field.maxLength
    ) {
      throw RegulatoryReportsError.invalidRow(
        position,
        `${field.name} is up to ${field.maxLength} digits, without signs or separators`,
      );
    }
    return field.kind === ReportFieldKind.Amount
      ? BigInt(value).toString()
      : value;
  }

  private static checkKeys(
    definition: DianFormatDefinition,
    rows: readonly ReadonlyMap<string, string>[],
  ): void {
    const seen = new Map<string, number>();
    rows.forEach((row, index) => {
      const key = definition.keyFields
        .map((name) => row.get(name) ?? '')
        .join('|');
      const first = seen.get(key);
      if (first !== undefined) {
        throw RegulatoryReportsError.invalidRow(
          index + 1,
          `repeats the ${definition.keyFields.join(', ')} of row ${first}`,
        );
      }
      seen.set(key, index + 1);
    });
  }

  private static documentOf(
    definition: DianFormatDefinition,
    submission: DianSubmission,
    number: number,
    rows: readonly ReadonlyMap<string, string>[],
  ): string {
    const total = rows.reduce(
      (sum, row) =>
        definition.totalFields.reduce(
          (acc, name) => acc + BigInt(row.get(name) ?? '0'),
          sum,
        ),
      0n,
    );
    const sent = DianExogenousReport.bogotaTimeOf(submission.sentAt);
    const header = [
      `<Ano>${sent.slice(0, 4)}</Ano>`,
      `<CodCpt>${submission.concept}</CodCpt>`,
      `<Formato>${definition.format}</Formato>`,
      `<Version>${definition.version}</Version>`,
      `<NumEnvio>${number}</NumEnvio>`,
      `<FecEnvio>${sent}</FecEnvio>`,
      `<FecInicial>${submission.periodStart}</FecInicial>`,
      `<FecFinal>${submission.periodEnd}</FecFinal>`,
      `<ValorTotal>${total}</ValorTotal>`,
      `<CantReg>${rows.length}</CantReg>`,
    ].join('');
    const elements = rows.map((row) => {
      const attributes = definition.fields
        .filter((field) => row.has(field.name))
        .map(
          (field) =>
            `${field.name}="${DianExogenousReport.escape(row.get(field.name) ?? '')}"`,
        )
        .join(' ');
      return `<${definition.element} ${attributes}/>`;
    });
    return [
      '<?xml version="1.0" encoding="ISO-8859-1"?>',
      `<mas xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:noNamespaceSchemaLocation="../xsd/${definition.format}.xsd">`,
      `<Cab>${header}</Cab>`,
      ...elements,
      '</mas>',
      '',
    ].join('\n');
  }

  private static fileNameOf(
    definition: DianFormatDefinition,
    submission: DianSubmission,
    number: number,
  ): string {
    const concept = String(submission.concept).padStart(2, '0');
    const format = String(definition.format).padStart(5, '0');
    const version = String(definition.version).padStart(2, '0');
    const year = DianExogenousReport.bogotaTimeOf(submission.sentAt).slice(
      0,
      4,
    );
    return `Dmuisca_${concept}${format}${version}${year}${String(number).padStart(8, '0')}.xml`;
  }

  private static bogotaTimeOf(instant: Date): string {
    return instant
      .toLocaleString('sv-SE', { timeZone: DianExogenousReport.TIME_ZONE })
      .replace(' ', 'T');
  }

  private static escape(value: string): string {
    return value
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&apos;');
  }
}
