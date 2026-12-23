import { DianEnvironment } from '../../documents/dian-environment.enum.ts';
import { DianStatus } from '../../documents/dian-status.enum.ts';
import { ElectronicDocumentType } from '../../documents/electronic-document-type.enum.ts';
import { ElectronicDocuments } from '../../documents/electronic-documents.ts';
import type { IssuerCredentials } from '../../documents/issuer-credentials.ts';
import { EInvoicingErrorCode } from '../../errors/einvoicing-error-code.enum.ts';
import type { ElectronicInvoicing } from '../../provider/electronic-invoicing.ts';
import { ElectronicDocumentSamples } from './electronic-document-samples.ts';

/** Creates the adapter under test, with nothing submitted, for the issuer of `ElectronicDocumentSamples`. */
export type ElectronicInvoicingFactory = (
  credentials: IssuerCredentials,
  environment: DianEnvironment,
) => ElectronicInvoicing | Promise<ElectronicInvoicing>;

/**
 * Behaviour every `ElectronicInvoicing` adapter shares, against the DIAN testing environment.
 * @param name Name of the adapter.
 * @param create Creates an adapter with nothing submitted.
 */
export function runElectronicInvoicingContract(
  name: string,
  create: ElectronicInvoicingFactory,
): void {
  describe(`ElectronicInvoicing contract: ${name}`, () => {
    const credentials = ElectronicDocumentSamples.CREDENTIALS;
    const environment = DianEnvironment.Testing;
    let provider: ElectronicInvoicing;

    beforeEach(async () => {
      provider = await create(credentials, environment);
    });

    it('accepts a valid invoice under the CUFE DIAN computes and finds it again', async () => {
      const invoice = ElectronicDocumentSamples.invoice();

      const submission = await provider.submit(invoice);

      expect(submission).toEqual({
        type: ElectronicDocumentType.Invoice,
        number: invoice.number,
        code: ElectronicDocuments.code(invoice, credentials, environment),
        status: DianStatus.Accepted,
        messages: [],
      });
      expect(await provider.find(invoice.type, invoice.number)).toEqual(
        submission,
      );
    });

    it('answers a repeated document as the first time and refuses its number with other content', async () => {
      const invoice = ElectronicDocumentSamples.invoice();
      const first = await provider.submit(invoice);

      expect(await provider.submit(invoice)).toEqual(first);
      await expect(
        provider.submit({
          ...invoice,
          subtotalMinor: invoice.subtotalMinor + 100,
          totalMinor: invoice.totalMinor + 100,
        }),
      ).rejects.toMatchObject({ code: EInvoicingErrorCode.DocumentConflict });
    });

    it('accepts a credit note on an accepted invoice and rejects one on an unknown invoice', async () => {
      const invoice = ElectronicDocumentSamples.invoice();
      const accepted = await provider.submit(invoice);

      const note = await provider.submit(
        ElectronicDocumentSamples.creditNote(invoice, accepted.code),
      );
      const orphan = await provider.submit({
        ...ElectronicDocumentSamples.creditNote(
          ElectronicDocumentSamples.invoice('SETP990000002'),
          accepted.code,
        ),
        number: 'NC2',
      });

      expect(note.status).toBe(DianStatus.Accepted);
      expect(orphan.status).toBe(DianStatus.Rejected);
      expect(orphan.messages).toHaveLength(1);
    });

    it('refuses a document that does not add up before sending it', async () => {
      const invoice = {
        ...ElectronicDocumentSamples.invoice(),
        totalMinor: 1,
      };

      await expect(provider.submit(invoice)).rejects.toMatchObject({
        code: EInvoicingErrorCode.InvalidDocument,
      });
      expect(await provider.find(invoice.type, invoice.number)).toBeNull();
    });

    it('accepts an electronic payroll under its CUNE', async () => {
      const payroll = ElectronicDocumentSamples.payroll();

      const submission = await provider.submit(payroll);

      expect(submission.status).toBe(DianStatus.Accepted);
      expect(submission.code).toBe(
        ElectronicDocuments.code(payroll, credentials, environment),
      );
    });
  });
}
