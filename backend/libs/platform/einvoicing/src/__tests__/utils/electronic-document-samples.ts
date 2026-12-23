import { FixedClock } from '@platform/kernel/test-utils';
import { ElectronicDocumentType } from '../../documents/electronic-document-type.enum.ts';
import type {
  PayrollDocument,
  SaleDocument,
} from '../../documents/electronic-document.ts';
import type { IssuerCredentials } from '../../documents/issuer-credentials.ts';
import { TaxCode } from '../../documents/tax-code.enum.ts';

/** Documents of one issuer that add up, issued at the instant of `FixedClock`. */
export class ElectronicDocumentSamples {
  static readonly ISSUER_NIT = '900373115';
  static readonly CREDENTIALS: IssuerCredentials = {
    technicalKey: 'sandbox-technical-key',
    softwarePin: 'sandbox-pin',
  };

  /**
   * An invoice of 100.000 pesos plus 19 % VAT.
   * @param number Its number.
   * @returns The invoice.
   */
  static invoice(number = 'SETP990000001'): SaleDocument {
    return {
      type: ElectronicDocumentType.Invoice,
      number,
      issuedAt: new FixedClock().now(),
      issuerNit: ElectronicDocumentSamples.ISSUER_NIT,
      counterpartId: '1020304050',
      subtotalMinor: 10_000_000,
      taxes: [{ code: TaxCode.Iva, amountMinor: 1_900_000 }],
      totalMinor: 11_900_000,
      reference: null,
    };
  }

  /**
   * A credit note that voids a whole invoice.
   * @param invoice The invoice it voids.
   * @param code Unique code DIAN accepted the invoice with.
   * @returns The note.
   */
  static creditNote(invoice: SaleDocument, code: string): SaleDocument {
    return {
      ...invoice,
      type: ElectronicDocumentType.CreditNote,
      number: 'NC1',
      reference: { number: invoice.number, code },
    };
  }

  /**
   * The payroll of an employee earning 2.000.000 pesos with 8 % of deductions.
   * @returns The payroll.
   */
  static payroll(): PayrollDocument {
    return {
      type: ElectronicDocumentType.Payroll,
      number: 'NE1',
      issuedAt: new FixedClock().now(),
      issuerNit: ElectronicDocumentSamples.ISSUER_NIT,
      counterpartId: '79123456',
      accruedMinor: 200_000_000,
      deductionsMinor: 16_000_000,
      totalMinor: 184_000_000,
      reference: null,
    };
  }
}
