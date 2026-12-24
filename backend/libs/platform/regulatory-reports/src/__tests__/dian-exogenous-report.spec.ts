import { DurationMs } from '@platform/kernel';
import { FixedClock } from '@platform/kernel/test-utils';
import { DianExogenousReport } from '../dian-exogenous-report.ts';
import { DianFormats } from '../dian-formats.ts';
import { RegulatoryReportsErrorCode } from '../errors/regulatory-reports-error-code.enum.ts';
import type { ReportRow } from '../report-types.ts';
import { SubmissionConcept } from '../submission-concept.enum.ts';

const clock = new FixedClock();
clock.advance(60 * DurationMs.Day + 15 * DurationMs.Hour);
const submission = {
  concept: SubmissionConcept.Insert,
  number: 7,
  sentAt: clock.now(),
  periodStart: '2017-01-01',
  periodEnd: '2017-12-31',
};
const company: ReportRow = {
  cpt: 5016,
  tdoc: 31,
  nid: '900555111',
  dv: 3,
  raz: 'Andean Pacific Holdings "APH" & Co',
  dir: 'Calle 100 # 7-33',
  dpto: '11',
  mun: '001',
  pais: 169,
  pago: 12_500_000,
  retp: '437500',
};
const person: ReportRow = {
  cpt: 5002,
  tdoc: 13,
  nid: '52123456',
  apl1: 'Méndez',
  nom1: 'Carolina',
  dpto: '05',
  mun: '001',
  dir: 'Carrera 43A # 1-50',
  pais: 169,
  pago: 3_000_000,
  pnded: 250_000,
};
const invalid = (code: RegulatoryReportsErrorCode) =>
  expect.objectContaining({ code });

describe('DianFormats', () => {
  it('picks the version that covers the reported year', () => {
    expect(DianFormats.forYear(1001, 2017)).toBe(DianFormats.PAYMENTS_1001_V9);
    expect(DianFormats.forYear(1001, 2024)).toBe(DianFormats.PAYMENTS_1001_V10);
    expect(
      [1003, 1005, 1006, 1007, 1008, 1009].map(
        (format) => DianFormats.forYear(format, 2024).version,
      ),
    ).toEqual([7, 8, 8, 9, 7, 7]);
    expect(() => DianFormats.forYear(1001, 2020)).toThrow(
      invalid(RegulatoryReportsErrorCode.NoVersion),
    );
    expect(() => DianFormats.forYear(1001, 2015)).toThrow(
      invalid(RegulatoryReportsErrorCode.NoVersion),
    );
    expect(() => DianFormats.forYear(1010, 2024)).toThrow(
      invalid(RegulatoryReportsErrorCode.NoVersion),
    );
  });
});

describe('DianExogenousReport', () => {
  const v9 = DianFormats.PAYMENTS_1001_V9;

  it('writes the format 1001 file with its header, totals and escaped values', () => {
    const [file, ...rest] = DianExogenousReport.render(v9, submission, [
      company,
      person,
    ]);

    expect(rest).toEqual([]);
    expect(file?.fileName).toBe('Dmuisca_010100109202500000007.xml');
    expect(file?.records).toBe(2);
    expect(file?.content.toString('latin1')).toBe(
      [
        '<?xml version="1.0" encoding="ISO-8859-1"?>',
        '<mas xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:noNamespaceSchemaLocation="../xsd/1001.xsd">',
        '<Cab><Ano>2025</Ano><CodCpt>1</CodCpt><Formato>1001</Formato><Version>9</Version><NumEnvio>7</NumEnvio><FecEnvio>2025-03-02T10:00:00</FecEnvio><FecInicial>2017-01-01</FecInicial><FecFinal>2017-12-31</FecFinal><ValorTotal>10018</ValorTotal><CantReg>2</CantReg></Cab>',
        '<pagos cpt="5016" tdoc="31" nid="900555111" dv="3" raz="Andean Pacific Holdings &quot;APH&quot; &amp; Co" dir="Calle 100 # 7-33" dpto="11" mun="001" pais="169" pago="12500000" pnded="0" ided="0" inded="0" retp="437500" reta="0" comun="0" simp="0" ndom="0" rcree="0" rasumc="0"/>',
        '<pagos cpt="5002" tdoc="13" nid="52123456" apl1="Méndez" nom1="Carolina" dir="Carrera 43A # 1-50" dpto="05" mun="001" pais="169" pago="3000000" pnded="250000" ided="0" inded="0" retp="0" reta="0" comun="0" simp="0" ndom="0" rcree="0" rasumc="0"/>',
        '</mas>',
        '',
      ].join('\n'),
    );
    expect(file?.content.includes(Buffer.from([0xe9]))).toBe(true);
  });

  it('splits a large report into files of the maximum records with consecutive numbers', () => {
    const small = { ...v9, maxRecords: 2 };
    const rows = [5001, 5002, 5003, 5004, 5005].map((cpt) => ({
      ...company,
      cpt,
    }));

    const files = DianExogenousReport.render(small, submission, rows);

    expect(
      files.map((file) => [file.fileName.slice(-12), file.records]),
    ).toEqual([
      ['00000007.xml', 2],
      ['00000008.xml', 2],
      ['00000009.xml', 1],
    ]);
    expect(files[2]?.content.toString('latin1')).toContain(
      '<NumEnvio>9</NumEnvio>',
    );
  });

  it.each([
    [{ ...company, cpt: null }, 'cpt is required'],
    [{ ...company, pago: -5 }, 'pago is up to 20 digits'],
    [{ ...company, pago: '1.000' }, 'pago is up to 20 digits'],
    [{ ...company, dpto: '110' }, 'dpto is up to 2 digits'],
    [{ ...company, raz: 'x'.repeat(451) }, 'raz is Latin-1 text'],
    [{ ...company, raz: 'Holdings ✓' }, 'raz is Latin-1 text'],
    [{ ...company, iva: 1 }, 'unknown fields iva'],
  ])('refuses a row that breaks the definition', (row, reason) => {
    expect(() => DianExogenousReport.render(v9, submission, [row])).toThrow(
      reason,
    );
  });

  it('refuses a repeated key and a submission out of range', () => {
    expect(() =>
      DianExogenousReport.render(v9, submission, [company, { ...company }]),
    ).toThrow(invalid(RegulatoryReportsErrorCode.InvalidRow));
    for (const bad of [
      { ...submission, number: 0 },
      { ...submission, periodEnd: '2016-12-31' },
      { ...submission, periodStart: '2024-01-01', periodEnd: '2024-12-31' },
    ]) {
      expect(() => DianExogenousReport.render(v9, bad, [company])).toThrow(
        invalid(RegulatoryReportsErrorCode.InvalidSubmission),
      );
    }
    expect(() => DianExogenousReport.render(v9, submission, [])).toThrow(
      invalid(RegulatoryReportsErrorCode.InvalidSubmission),
    );
  });

  it('writes version 10 without the check digit and the simplified regime amount', () => {
    const v10 = DianFormats.PAYMENTS_1001_V10;
    const period = {
      ...submission,
      periodStart: '2024-01-01',
      periodEnd: '2024-12-31',
    };
    const current: ReportRow = Object.fromEntries(
      Object.entries(company).filter(([name]) => name !== 'dv'),
    );

    const [file] = DianExogenousReport.render(v10, period, [current]);

    expect(file?.content.toString('latin1')).toContain(
      '<pagos cpt="5016" tdoc="31" nid="900555111" raz="Andean Pacific Holdings &quot;APH&quot; &amp; Co" dir="Calle 100 # 7-33" dpto="11" mun="001" pais="169" pago="12500000" pnded="0" ided="0" inded="0" retp="437500" reta="0" comun="0" ndom="0"/>',
    );
    expect(file?.content.toString('latin1')).toContain(
      '<Version>10</Version><NumEnvio>7</NumEnvio><FecEnvio>2025-03-02T10:00:00</FecEnvio><FecInicial>2024-01-01</FecInicial><FecFinal>2024-12-31</FecFinal><ValorTotal>5016</ValorTotal>',
    );
    expect(() => DianExogenousReport.render(v10, period, [company])).toThrow(
      'unknown fields dv',
    );
    expect(() =>
      DianExogenousReport.render(v10, period, [
        { ...current, pago: '1'.repeat(19) },
      ]),
    ).toThrow('pago is up to 18 digits');
  });

  it('writes the other formats of 2024 with the total and the lengths their annexes set', () => {
    const period = {
      ...submission,
      periodStart: '2024-01-01',
      periodEnd: '2024-12-31',
    };
    const withheld = {
      cpt: 1302,
      tdoc: 31,
      nid: '900555111',
      raz: 'Banco Andino',
      dir: 'Calle 100 # 7-33',
      dpto: '11',
      mcpo: '001',
      valor: 40_000_000,
      ret: 1_000_000,
    };
    const vat = { tdoc: 31, nid: '900555111', raz: 'Banco Andino', vimp: 10 };

    const [rets] = DianExogenousReport.render(
      DianFormats.WITHHELD_1003_V7,
      period,
      [withheld, { ...withheld, nid: '800111222', ret: 500_000 }],
    );
    const [deductible] = DianExogenousReport.render(
      DianFormats.DEDUCTIBLE_VAT_1005_V8,
      period,
      [vat, { ...vat, tdoc: 13, nid: '52123456' }],
    );

    expect(rets?.content.toString('latin1')).toContain(
      '<ValorTotal>1500000</ValorTotal>',
    );
    expect(rets?.content.toString('latin1')).toContain(
      '<rets cpt="1302" tdoc="31" nid="900555111" raz="Banco Andino" dir="Calle 100 # 7-33" dpto="11" mcpo="001" valor="40000000" ret="1000000"/>',
    );
    expect(deductible?.content.toString('latin1')).toContain(
      '<ValorTotal>44</ValorTotal>',
    );
    expect(() =>
      DianExogenousReport.render(DianFormats.WITHHELD_1003_V7, period, [
        { ...withheld, dir: 'Cra 1' },
      ]),
    ).toThrow('dir is Latin-1 text of 8 to 200 characters');
  });
});
