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
const text = (
  name: string,
  maxLength: number,
  minLength = 0,
  required = false,
): ReportField => ({
  name,
  kind: ReportFieldKind.Text,
  maxLength,
  minLength,
  required,
});
const amount = (name: string, maxLength = 20): ReportField => ({
  name,
  kind: ReportFieldKind.Amount,
  maxLength,
  required: true,
});
const third = (checkDigit: boolean): ReportField[] => [
  code('tdoc', 2, true),
  text('nid', 20, 0, true),
  ...(checkDigit ? [code('dv', 1, false)] : []),
  text('apl1', 60),
  text('apl2', 60),
  text('nom1', 60),
  text('nom2', 60),
  text('raz', 450),
];
const RESOLUTION_162 = 'DIAN Resolution 000162 of 2023, annex';
const balanceFields: readonly ReportField[] = [
  code('cpt', 4, true),
  ...third(true),
  text('dir', 200, 2),
  code('dpto', 2, false),
  code('mun', 3, false),
  code('pais', 4, true),
  amount('sal'),
];

/**
 * The versions of the DIAN exogenous information formats the platform knows, as data copied from their technical
 * annexes. A new version is a new definition with its first year, and the version it replaces gets a last year, so a
 * report of an old year is still generated with the format of that year.
 */
export class DianFormats {
  /** Format 1001 version 9, payments and withholdings of tax year 2017, from annex 15 of Resolution 000068 of 2016. */
  static readonly PAYMENTS_1001_V9: DianFormatDefinition = {
    format: 1001,
    version: 9,
    firstYear: 2017,
    lastYear: 2017,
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
      amount('rcree'),
      amount('rasumc'),
    ],
    keyFields: ['cpt', 'tdoc', 'nid'],
    totalFields: ['cpt'],
    maxRecords: 5000,
    source: 'DIAN Resolution 000068 of 2016, annex 15',
  };

  /**
   * Format 1001 version 10, payments and withholdings, from 2024 on. It drops the check digit and the simplified
   * regime amount of version 9, caps amounts at 18 digits and totals the concept codes, as its annex says.
   */
  static readonly PAYMENTS_1001_V10: DianFormatDefinition = {
    format: 1001,
    version: 10,
    firstYear: 2024,
    lastYear: null,
    element: 'pagos',
    fields: [
      code('cpt', 4, true),
      ...third(false),
      text('dir', 200),
      code('dpto', 2, false),
      code('mun', 3, false),
      code('pais', 4, true),
      ...[
        'pago',
        'pnded',
        'ided',
        'inded',
        'retp',
        'reta',
        'comun',
        'ndom',
      ].map((name) => amount(name, 18)),
    ],
    keyFields: ['cpt', 'tdoc', 'nid'],
    totalFields: ['cpt'],
    maxRecords: 5000,
    source: `${RESOLUTION_162} 18`,
  };

  /** Format 1003 version 7, withholdings others made on the reporter, from 2024 on; it totals the withholdings. */
  static readonly WITHHELD_1003_V7: DianFormatDefinition = {
    format: 1003,
    version: 7,
    firstYear: 2024,
    lastYear: null,
    element: 'rets',
    fields: [
      code('cpt', 4, true),
      ...third(true),
      text('dir', 200, 8, true),
      code('dpto', 2, true),
      code('mcpo', 3, true),
      amount('valor'),
      amount('ret'),
    ],
    keyFields: ['cpt', 'tdoc', 'nid'],
    totalFields: ['ret'],
    maxRecords: 5000,
    source: `${RESOLUTION_162} 19`,
  };

  /** Format 1005 version 8, deductible VAT, from 2024 on; it totals the document types, as its annex says. */
  static readonly DEDUCTIBLE_VAT_1005_V8: DianFormatDefinition = {
    format: 1005,
    version: 8,
    firstYear: 2024,
    lastYear: null,
    element: 'impventas',
    fields: [...third(true), amount('vimp'), amount('ivade'), amount('ivavcg')],
    keyFields: ['tdoc', 'nid'],
    totalFields: ['tdoc'],
    maxRecords: 5000,
    source: `${RESOLUTION_162} 21`,
  };

  /** Format 1006 version 8, generated VAT and consumption tax, from 2024 on; it totals the document types. */
  static readonly GENERATED_VAT_1006_V8: DianFormatDefinition = {
    format: 1006,
    version: 8,
    firstYear: 2024,
    lastYear: null,
    element: 'impoventas',
    fields: [...third(true), amount('imp'), amount('iva'), amount('icon')],
    keyFields: ['tdoc', 'nid'],
    totalFields: ['tdoc'],
    maxRecords: 5000,
    source: `${RESOLUTION_162} 22`,
  };

  /** Format 1007 version 9, income received, from 2024 on; it totals the concept codes, as its annex says. */
  static readonly INCOME_1007_V9: DianFormatDefinition = {
    format: 1007,
    version: 9,
    firstYear: 2024,
    lastYear: null,
    element: 'ingresos',
    fields: [
      code('cpt', 4, true),
      ...third(false),
      code('pais', 4, true),
      amount('ibru', 18),
      amount('dred', 18),
    ],
    keyFields: ['cpt', 'tdoc', 'nid'],
    totalFields: ['cpt'],
    maxRecords: 5000,
    source: `${RESOLUTION_162} 20`,
  };

  /** Format 1008 version 7, accounts receivable at December 31, from 2024 on; it totals the balances. */
  static readonly RECEIVABLES_1008_V7: DianFormatDefinition = {
    format: 1008,
    version: 7,
    firstYear: 2024,
    lastYear: null,
    element: 'saldoscc',
    fields: balanceFields,
    keyFields: ['cpt', 'tdoc', 'nid'],
    totalFields: ['sal'],
    maxRecords: 5000,
    source: `${RESOLUTION_162} 24`,
  };

  /** Format 1009 version 7, accounts payable at December 31, from 2024 on; it totals the balances. */
  static readonly PAYABLES_1009_V7: DianFormatDefinition = {
    format: 1009,
    version: 7,
    firstYear: 2024,
    lastYear: null,
    element: 'saldoscp',
    fields: balanceFields,
    keyFields: ['cpt', 'tdoc', 'nid'],
    totalFields: ['sal'],
    maxRecords: 5000,
    source: `${RESOLUTION_162} 23`,
  };

  /** Every known definition. */
  static readonly ALL: readonly DianFormatDefinition[] = [
    DianFormats.PAYMENTS_1001_V9,
    DianFormats.PAYMENTS_1001_V10,
    DianFormats.WITHHELD_1003_V7,
    DianFormats.DEDUCTIBLE_VAT_1005_V8,
    DianFormats.GENERATED_VAT_1006_V8,
    DianFormats.INCOME_1007_V9,
    DianFormats.RECEIVABLES_1008_V7,
    DianFormats.PAYABLES_1009_V7,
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
