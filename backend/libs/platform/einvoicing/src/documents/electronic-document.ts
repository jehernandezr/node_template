import type { ElectronicDocumentType } from './electronic-document-type.enum.ts';
import type { TaxCode } from './tax-code.enum.ts';

/** Sale document types: invoices, equivalent documents, notes and support documents. */
export type SaleDocumentType = Exclude<
  ElectronicDocumentType,
  ElectronicDocumentType.Payroll | ElectronicDocumentType.PayrollAdjustment
>;

/** Payroll document types: the payroll of an employee and its adjustment. */
export type PayrollDocumentType =
  ElectronicDocumentType.Payroll | ElectronicDocumentType.PayrollAdjustment;

/** A tax of a sale document, in minor units of pesos. */
export interface DocumentTax {
  readonly code: TaxCode;
  readonly amountMinor: number;
}

/** The accepted document a note or an adjustment corrects. */
export interface DocumentReference {
  readonly number: string;
  readonly code: string;
}

/**
 * A sale document: an invoice, an equivalent document, a note or a support document. Amounts are whole minor units
 * of pesos. In a support document the issuer is the buyer and `counterpartId` is the seller who cannot invoice.
 */
export interface SaleDocument {
  readonly type: SaleDocumentType;
  readonly number: string;
  readonly issuedAt: Date;
  readonly issuerNit: string;
  readonly counterpartId: string;
  readonly subtotalMinor: number;
  readonly taxes: readonly DocumentTax[];
  readonly totalMinor: number;
  readonly reference: DocumentReference | null;
}

/** The electronic payroll of one employee for one period, in whole minor units of pesos. */
export interface PayrollDocument {
  readonly type: PayrollDocumentType;
  readonly number: string;
  readonly issuedAt: Date;
  readonly issuerNit: string;
  readonly counterpartId: string;
  readonly accruedMinor: number;
  readonly deductionsMinor: number;
  readonly totalMinor: number;
  readonly reference: DocumentReference | null;
}

/** Any document a technology provider takes to DIAN. */
export type ElectronicDocument = SaleDocument | PayrollDocument;
