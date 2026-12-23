import { RegulatoryReportsError } from './errors/regulatory-reports-error.ts';
import { ReportFieldKind } from './report-field-kind.enum.ts';
import type { DianFormatDefinition, ReportField } from './report-types.ts';

const code = (
  name: string,
  maxLength: number,
  required: boolean,
): ReportField => ({
  name,
  kind: ReportFieldKind.Code,
  maxLength,
  required,
});
const text = (name: string, maxLength: number): ReportField => ({
  name,
  kind: ReportFieldKind.Text,
  maxLength,
  required: false,
});
const amount = (name: string, maxLength = 20): ReportField => ({
  name,
  kind: ReportFieldKind.Amount,
  maxLength,
  required: true,
});

/**
 * The versions of the DIAN exogenous information formats the platform knows, as data copied from their technical
 * annexes. A new version is a new definition with its first year, and the version it replaces gets a last year, so a
 * report of an old year is still generated with the format of that year.
 */
export class DianFormats {
  /** Format 1001 version 9, payments and withholdings, from the annex of Resolution 000068 of 2016. */
  static readonly PAYMENTS_1001_V9: DianFormatDefinition = {
    format: 1001,
    version: 9,
    firstYear: 2016,
    lastYear: 2023,
    element: 'pagos',
    fields: [
      code('cpt', 4, true),
      code('tdoc', 2, true),
      {
        name: 'nid',
        kind: ReportFieldKind.Text,
        maxLength: 20,
        required: true,
      },
      code('dv', 1, false),
      text('apl1', 60),
      text('apl2', 60),
      text('nom1', 60),
      text('nom2', 60),
      text('raz', 450),
      text('dir', 200),
      code('dpto', 2, false),
      code('mun', 3, false),
      code('pais', 4, true),
      amount('pago'),
      amount('pnded'),
      amount('ided'),
      amount('inded'),
      amount('retp'),
      amount('reta'),
      amount('comun'),
      amount('simp'),
      amount('ndom'),
    ],
    keyFields: ['cpt', 'tdoc', 'nid'],
    totalFields: ['pago', 'pnded'],
    maxRecords: 5000,
    source: 'DIAN Resolution 000068 of 2016, annex 15',
  };

  /**
   * Format 1001 version 10, payments and withholdings, from annex 18 of Resolution 000162 of 2023. It drops the check
   * digit and the simplified regime amount of version 9 and caps amounts at 18 digits.
   */
  static readonly PAYMENTS_1001_V10: DianFormatDefinition = {
    format: 1001,
    version: 10,
    firstYear: 2024,
    lastYear: null,
    element: 'pagos',
    fields: [
      code('cpt', 4, true),
      code('tdoc', 2, true),
      {
        name: 'nid',
        kind: ReportFieldKind.Text,
        maxLength: 20,
        required: true,
      },
      text('apl1', 60),
      text('apl2', 60),
      text('nom1', 60),
      text('nom2', 60),
      text('raz', 450),
      text('dir', 200),
      code('dpto', 2, false),
      code('mun', 3, false),
      code('pais', 4, true),
      amount('pago', 18),
      amount('pnded', 18),
      amount('ided', 18),
      amount('inded', 18),
      amount('retp', 18),
      amount('reta', 18),
      amount('comun', 18),
      amount('ndom', 18),
    ],
    keyFields: ['cpt', 'tdoc', 'nid'],
    totalFields: ['pago', 'pnded'],
    maxRecords: 5000,
    source: 'DIAN Resolution 000162 of 2023, annex 18',
  };

  /** Every known definition. */
  static readonly ALL: readonly DianFormatDefinition[] = [
    DianFormats.PAYMENTS_1001_V9,
    DianFormats.PAYMENTS_1001_V10,
  ];

  /**
   * Finds the version of a format that covers a reported year.
   * @param format The format number, such as 1001.
   * @param year The year the information is about.
   * @param definitions Where to look; the known definitions by default.
   * @returns The definition of that year.
   * @throws RegulatoryReportsError `NO_VERSION` when no definition covers the year.
   */
  static forYear(
    format: number,
    year: number,
    definitions: readonly DianFormatDefinition[] = DianFormats.ALL,
  ): DianFormatDefinition {
    const found = definitions.find(
      (definition) =>
        definition.format === format &&
        definition.firstYear <= year &&
        (definition.lastYear === null || year <= definition.lastYear),
    );
    if (found === undefined) {
      throw RegulatoryReportsError.noVersion(String(format), year);
    }
    return found;
  }
}
