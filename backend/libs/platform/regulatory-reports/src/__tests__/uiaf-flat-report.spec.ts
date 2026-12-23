import { RegulatoryReportsErrorCode } from '../errors/regulatory-reports-error-code.enum.ts';
import type { ReportRow } from '../report-types.ts';
import { UiafFlatReport } from '../uiaf-flat-report.ts';
import { UiafFormats } from '../uiaf-formats.ts';

const cash = UiafFormats.CASH_TRANSACTIONS_2016;
const submission = { entityCode: '02123ABCD', cutoff: '2024-04-30' };
const company: ReportRow = {
  date: '2024-04-01',
  currencyAmount: 25_000,
  pesoAmount: '98750000.5',
  currency: '02',
  documentType: 31,
  documentNumber: '9005551113',
  companyName: 'Andean Pacific Holdings',
  daneCode: '11001',
  transactionType: 1,
  counterpartDocumentType: 'Tax ID',
  counterpartDocumentNumber: 'US445566',
  counterpartCompanyName: 'Gulf Traders LLC',
  country: 'US',
  city: 'Miami',
  details: 'Machine parts',
};
const lines = (content: Buffer) =>
  content.toString('latin1').split('\r\n').slice(0, -1);
const at = (line: string | undefined, start: number, end: number) =>
  line?.slice(start - 1, end);

describe('UiafFormats', () => {
  it('places the fields of a detail one after another up to the record length', () => {
    const ends = cash.fields.reduce(
      (previous, field) => (field.start === previous + 1 ? field.end : -1),
      10,
    );

    expect(ends).toBe(cash.recordLength);
  });
});

describe('UiafFlatReport', () => {
  it('writes the header, the numbered details and the trailer at the annex positions', () => {
    const file = UiafFlatReport.render(cash, submission, [
      company,
      {
        ...company,
        documentNumber: '52123456',
        companyName: null,
        lastName: 'Méndez',
        firstName: 'Carolina',
      },
    ]);
    const [header, first, second, trailer, ...rest] = lines(file.content);

    expect(rest).toEqual([]);
    expect(file.fileName).toBe('02123ABCD_20240430.txt');
    expect(file.records).toBe(2);
    expect(
      [header, first, second, trailer].map((line) => line?.length),
    ).toEqual([632, 632, 632, 632]);
    expect(header?.slice(0, 40)).toBe(
      '000000000002123ABCD2024-04-300000000002X',
    );
    expect(trailer?.slice(0, 30)).toBe('000000000002123ABCD0000000002X');
    expect(at(first, 1, 64)).toBe(
      '00000000012024-04-0100000000000025000.0000000000098750000.500231',
    );
    expect(at(first, 65, 84)).toBe('9005551113          ');
    expect(at(first, 85, 124)?.trim()).toBe('');
    expect(at(first, 245, 310)?.trimEnd()).toBe(
      `Andean Pacific Holdings${' '.repeat(37)}110011`,
    );
    expect(at(first, 571, 632)?.trimEnd()).toBe(
      `USMiami${' '.repeat(15)}Machine parts`,
    );
    expect(at(second, 1, 10)).toBe('0000000002');
    expect(at(second, 85, 124)?.trimEnd()).toBe('Méndez');
    expect(file.content.includes(Buffer.from([0xe9]))).toBe(true);
  });

  it('reports a month without transactions as a header and a trailer with a zero count', () => {
    const file = UiafFlatReport.render(cash, submission, []);

    expect(lines(file.content).map((line) => line.slice(19, 39))).toEqual([
      '2024-04-300000000000',
      '0000000000XXXXXXXXXX',
    ]);
  });

  it.each([
    [{ ...company, date: '2024-02-30' }, 'date is a YYYY-MM-DD date'],
    [{ ...company, pesoAmount: '1.005' }, 'pesoAmount is up to 17 digits'],
    [
      { ...company, pesoAmount: '1'.repeat(18) },
      'pesoAmount is up to 17 digits',
    ],
    [{ ...company, daneCode: '110010' }, 'daneCode is up to 5 digits'],
    [{ ...company, city: 'x'.repeat(21) }, 'city is Latin-1 text of up to 20'],
    [{ ...company, details: 'Parts ✓' }, 'details is Latin-1 text'],
    [{ ...company, documentNumber: ' ' }, 'documentNumber is required'],
    [{ ...company, iva: 1 }, 'unknown fields iva'],
  ])('refuses a row that breaks the annex', (row, reason) => {
    expect(() => UiafFlatReport.render(cash, submission, [row])).toThrow(
      reason,
    );
  });

  it.each([
    { ...submission, cutoff: '2024-04-29' },
    { ...submission, cutoff: '2024-13-31' },
    { ...submission, entityCode: '02-123' },
    { ...submission, entityCode: '0212345678' },
  ])('refuses a submission out of range', (bad) => {
    expect(() => UiafFlatReport.render(cash, bad, [company])).toThrow(
      expect.objectContaining({
        code: RegulatoryReportsErrorCode.InvalidSubmission,
      }),
    );
  });
});
