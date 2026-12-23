import { ReportFieldKind } from './report-field-kind.enum.ts';
import type { FixedWidthField, UiafFormatDefinition } from './report-types.ts';

const field = (
  name: string,
  kind: ReportFieldKind,
  start: number,
  end: number,
  required: boolean,
): FixedWidthField => ({ name, kind, start, end, required });
const { Code, Text, Decimal } = ReportFieldKind;
const Day = ReportFieldKind.Date;

/**
 * The UIAF reports the platform knows, as data copied from their technical annexes. Each annex fixes the record
 * length and the positions of the fields; the header, the consecutive numbers and the trailer are the generator's.
 */
export class UiafFormats {
  /**
   * Individual cash transactions of 10,000,000 pesos or more, monthly, from annex 1 of February 2016 for the
   * subjects of Resolution 285 of 2007 (customs, ports, free zones, carriers).
   */
  static readonly CASH_TRANSACTIONS_2016: UiafFormatDefinition = {
    name: 'cash-transactions',
    recordLength: 632,
    fields: [
      field('date', Day, 11, 20, true),
      field('currencyAmount', Decimal, 21, 40, true),
      field('pesoAmount', Decimal, 41, 60, true),
      field('currency', Code, 61, 62, true),
      field('documentType', Code, 63, 64, true),
      field('documentNumber', Text, 65, 84, true),
      field('lastName', Text, 85, 124, false),
      field('secondLastName', Text, 125, 164, false),
      field('firstName', Text, 165, 204, false),
      field('otherNames', Text, 205, 244, false),
      field('companyName', Text, 245, 304, false),
      field('daneCode', Code, 305, 309, true),
      field('transactionType', Code, 310, 310, true),
      field('counterpartDocumentType', Text, 311, 330, true),
      field('counterpartDocumentNumber', Text, 331, 350, true),
      field('counterpartLastName', Text, 351, 390, false),
      field('counterpartSecondLastName', Text, 391, 430, false),
      field('counterpartFirstName', Text, 431, 470, false),
      field('counterpartOtherNames', Text, 471, 510, false),
      field('counterpartCompanyName', Text, 511, 570, false),
      field('country', Text, 571, 572, false),
      field('city', Text, 573, 592, false),
      field('details', Text, 593, 632, false),
    ],
    source: 'UIAF annex 1, individual cash transactions, February 2016',
  };
}
