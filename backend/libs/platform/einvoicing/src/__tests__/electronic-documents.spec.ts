import { createHash } from 'node:crypto';
import { DianEnvironment } from '../documents/dian-environment.enum.ts';
import { ElectronicDocumentType } from '../documents/electronic-document-type.enum.ts';
import type {
  ElectronicDocument,
  SaleDocument,
} from '../documents/electronic-document.ts';
import { ElectronicDocuments } from '../documents/electronic-documents.ts';
import { TaxCode } from '../documents/tax-code.enum.ts';
import { EInvoicingErrorCode } from '../errors/einvoicing-error-code.enum.ts';
import { ElectronicDocumentSamples } from './utils/index.ts';

describe('ElectronicDocuments', () => {
  const credentials = ElectronicDocumentSamples.CREDENTIALS;
  const testing = DianEnvironment.Testing;

  it('chains the CUFE fields of an invoice in Colombian time, with every tax and the technical key', () => {
    const invoice = ElectronicDocumentSamples.invoice();
    const at = new Date(invoice.issuedAt.getTime() - 5 * 60 * 60 * 1000);
    const date = at.toISOString().slice(0, 10);
    const time = `${at.toISOString().slice(11, 19)}-05:00`;

    const input = ElectronicDocuments.codeInput(invoice, credentials, testing);

    expect(input).toBe(
      `SETP990000001${date}${time}100000.000119000.00040.00030.00119000.00` +
        `9003731151020304050sandbox-technical-key2`,
    );
    expect(ElectronicDocuments.code(invoice, credentials, testing)).toBe(
      createHash('sha384').update(input).digest('hex'),
    );
  });

  it('signs a note with the software PIN instead of the technical key', () => {
    const invoice = ElectronicDocumentSamples.invoice();
    const note = ElectronicDocumentSamples.creditNote(invoice, 'cufe');

    const input = ElectronicDocuments.codeInput(note, credentials, testing);

    expect(input.endsWith('1020304050sandbox-pin2')).toBe(true);
  });

  it('puts the seller before the issuer in a support document', () => {
    const support: SaleDocument = {
      ...ElectronicDocumentSamples.invoice('DS1'),
      type: ElectronicDocumentType.SupportDocument,
    };

    const input = ElectronicDocuments.codeInput(support, credentials, testing);

    expect(input).toContain(
      '0119000.00119000.001020304050900373115sandbox-pin2',
    );
  });

  it('chains accrued, deductions and total of a payroll with its XML type', () => {
    const payroll = ElectronicDocumentSamples.payroll();

    const input = ElectronicDocuments.codeInput(
      payroll,
      credentials,
      DianEnvironment.Production,
    );

    expect(input).toContain(
      '2000000.00160000.001840000.0090037311579123456102sandbox-pin1',
    );
  });

  it.each([
    ['a number without consecutive', { number: 'SETP' }],
    ['a NIT with letters', { issuerNit: '90037311X' }],
    ['a fractional amount', { subtotalMinor: 0.5, totalMinor: 1_900_000.5 }],
    ['a total that does not add up', { totalMinor: 1 }],
    [
      'a tax twice',
      {
        taxes: [
          { code: TaxCode.Iva, amountMinor: 950_000 },
          { code: TaxCode.Iva, amountMinor: 950_000 },
        ],
      },
    ],
    ['a reference on an invoice', { reference: { number: 'X1', code: 'c' } }],
  ])('refuses %s', (_case, change) => {
    expect(() =>
      ElectronicDocuments.check({
        ...ElectronicDocumentSamples.invoice(),
        ...change,
      }),
    ).toThrow(
      expect.objectContaining({ code: EInvoicingErrorCode.InvalidDocument }),
    );
  });

  it('refuses a note without reference, a support document with INC and a payroll that does not add up', () => {
    const invoice = ElectronicDocumentSamples.invoice();
    const invalid: ElectronicDocument[] = [
      {
        ...ElectronicDocumentSamples.creditNote(invoice, 'c'),
        reference: null,
      },
      {
        ...invoice,
        type: ElectronicDocumentType.SupportDocument,
        taxes: [{ code: TaxCode.Inc, amountMinor: 1_900_000 }],
      },
      { ...ElectronicDocumentSamples.payroll(), deductionsMinor: 0 },
    ];

    for (const document of invalid) {
      expect(() => ElectronicDocuments.check(document)).toThrow(
        expect.objectContaining({ code: EInvoicingErrorCode.InvalidDocument }),
      );
    }
  });
});
