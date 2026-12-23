import { createHash } from 'node:crypto';
import { EInvoicingError } from '../errors/einvoicing-error.ts';
import type { DianEnvironment } from './dian-environment.enum.ts';
import { ElectronicDocumentType } from './electronic-document-type.enum.ts';
import type {
  ElectronicDocument,
  PayrollDocument,
  SaleDocument,
} from './electronic-document.ts';
import type { IssuerCredentials } from './issuer-credentials.ts';
import { TaxCode } from './tax-code.enum.ts';

const COLOMBIA_OFFSET_MS = -5 * 60 * 60 * 1000;
const NUMBER = /^[A-Z0-9]{0,4}[0-9]{1,10}$/;
const NIT = /^[0-9]{5,15}$/;
const COUNTERPART = /^[A-Za-z0-9-]{3,20}$/;
const INVOICE_TYPES: ReadonlySet<ElectronicDocumentType> = new Set([
  ElectronicDocumentType.Invoice,
  ElectronicDocumentType.ExportInvoice,
  ElectronicDocumentType.ContingencyInvoice,
]);
const SUPPORT_TYPES: ReadonlySet<ElectronicDocumentType> = new Set([
  ElectronicDocumentType.SupportDocument,
  ElectronicDocumentType.SupportAdjustment,
]);
const CORRECTION_TYPES: ReadonlySet<ElectronicDocumentType> = new Set([
  ElectronicDocumentType.CreditNote,
  ElectronicDocumentType.DebitNote,
  ElectronicDocumentType.SupportAdjustment,
  ElectronicDocumentType.PayrollAdjustment,
]);
const CODE_TAXES = [TaxCode.Iva, TaxCode.Inc, TaxCode.Ica] as const;

/**
 * Rules of DIAN electronic documents that hold before any provider sees them, and their unique code: the CUFE of an
 * invoice (signed with the technical key), the CUDE of a note or equivalent document, the CUDS of a support document
 * and the CUNE of a payroll (signed with the software PIN), each a SHA-384 of its fields in the order of the DIAN
 * technical annex, with amounts in pesos with two decimals and the date and time in Colombia (UTC-5).
 */
export class ElectronicDocuments {
  /**
   * Whether a document is a payroll or its adjustment.
   * @param document The document.
   * @returns True for a payroll document.
   */
  static isPayroll(document: ElectronicDocument): document is PayrollDocument {
    return (
      document.type === ElectronicDocumentType.Payroll ||
      document.type === ElectronicDocumentType.PayrollAdjustment
    );
  }

  /**
   * Whether the document corrects another, so it must name it in `reference`.
   * @param document The document.
   * @returns True for notes and adjustments.
   */
  static isCorrection(document: ElectronicDocument): boolean {
    return CORRECTION_TYPES.has(document.type);
  }

  /**
   * Checks the rules every provider would refuse the document for: number, NIT, amounts in whole non-negative minor
   * units that add up, one entry per tax, only VAT on a support document and a reference exactly on corrections.
   * @param document The document.
   * @throws EInvoicingError With `INVALID_DOCUMENT` naming the first rule it breaks.
   */
  static check(document: ElectronicDocument): void {
    const fail = (reason: string): never => {
      throw EInvoicingError.invalidDocument(document.number, reason);
    };
    if (!NUMBER.test(document.number)) {
      fail('number must be a prefix of up to 4 characters and a consecutive');
    }
    if (!NIT.test(document.issuerNit)) {
      fail('issuer NIT must be 5 to 15 digits without check digit');
    }
    if (!COUNTERPART.test(document.counterpartId)) {
      fail('counterpart id must be 3 to 20 letters, digits or hyphens');
    }
    if (Number.isNaN(document.issuedAt.getTime())) {
      fail('issue date is not a date');
    }
    if (
      ElectronicDocuments.isCorrection(document) !==
      (document.reference !== null)
    ) {
      fail('a reference is required exactly on notes and adjustments');
    }
    const amounts = ElectronicDocuments.isPayroll(document)
      ? [document.accruedMinor, document.deductionsMinor, document.totalMinor]
      : [
          document.subtotalMinor,
          document.totalMinor,
          ...document.taxes.map((tax) => tax.amountMinor),
        ];
    if (
      !amounts.every((amount) => Number.isSafeInteger(amount) && amount >= 0)
    ) {
      fail('amounts must be whole non-negative minor units');
    }
    if (ElectronicDocuments.isPayroll(document)) {
      if (
        document.accruedMinor - document.deductionsMinor !==
        document.totalMinor
      ) {
        fail('total must be the accrued amount less the deductions');
      }
      return;
    }
    ElectronicDocuments.checkSale(document, fail);
  }

  /**
   * The text whose SHA-384 is the unique code of the document, for comparing it with the one a provider computed.
   * @param document The document, already checked.
   * @param credentials Technical key and software PIN of the issuer.
   * @param environment DIAN environment it is sent to.
   * @returns The concatenated fields.
   */
  static codeInput(
    document: ElectronicDocument,
    credentials: IssuerCredentials,
    environment: DianEnvironment,
  ): string {
    const { date, time } = ElectronicDocuments.colombianMoment(
      document.issuedAt,
    );
    const pesos = ElectronicDocuments.pesos;
    if (ElectronicDocuments.isPayroll(document)) {
      return [
        document.number,
        date,
        time,
        pesos(document.accruedMinor),
        pesos(document.deductionsMinor),
        pesos(document.totalMinor),
        document.issuerNit,
        document.counterpartId,
        document.type,
        credentials.softwarePin,
        environment,
      ].join('');
    }
    const taxOf = (code: TaxCode): string =>
      pesos(document.taxes.find((tax) => tax.code === code)?.amountMinor ?? 0);
    if (SUPPORT_TYPES.has(document.type)) {
      return [
        document.number,
        date,
        time,
        pesos(document.subtotalMinor),
        TaxCode.Iva,
        taxOf(TaxCode.Iva),
        pesos(document.totalMinor),
        document.counterpartId,
        document.issuerNit,
        credentials.softwarePin,
        environment,
      ].join('');
    }
    return [
      document.number,
      date,
      time,
      pesos(document.subtotalMinor),
      ...CODE_TAXES.flatMap((code) => [code, taxOf(code)]),
      pesos(document.totalMinor),
      document.issuerNit,
      document.counterpartId,
      INVOICE_TYPES.has(document.type)
        ? credentials.technicalKey
        : credentials.softwarePin,
      environment,
    ].join('');
  }

  /**
   * The unique code of the document: CUFE, CUDE, CUDS or CUNE by its type.
   * @param document The document, already checked.
   * @param credentials Technical key and software PIN of the issuer.
   * @param environment DIAN environment it is sent to.
   * @returns 96 lowercase hex characters.
   */
  static code(
    document: ElectronicDocument,
    credentials: IssuerCredentials,
    environment: DianEnvironment,
  ): string {
    return createHash('sha384')
      .update(ElectronicDocuments.codeInput(document, credentials, environment))
      .digest('hex');
  }

  private static checkSale(
    document: SaleDocument,
    fail: (reason: string) => never,
  ): void {
    const codes = document.taxes.map((tax) => tax.code);
    if (new Set(codes).size !== codes.length) {
      fail('each tax appears once');
    }
    if (
      SUPPORT_TYPES.has(document.type) &&
      codes.some((code) => code !== TaxCode.Iva)
    ) {
      fail('a support document carries only VAT');
    }
    const taxes = document.taxes.reduce((sum, tax) => sum + tax.amountMinor, 0);
    if (document.subtotalMinor + taxes !== document.totalMinor) {
      fail('total must be the subtotal plus the taxes');
    }
  }

  private static colombianMoment(at: Date): { date: string; time: string } {
    const local = new Date(at.getTime() + COLOMBIA_OFFSET_MS).toISOString();
    return { date: local.slice(0, 10), time: `${local.slice(11, 19)}-05:00` };
  }

  private static pesos(minor: number): string {
    return `${Math.trunc(minor / 100)}.${String(minor % 100).padStart(2, '0')}`;
  }
}
