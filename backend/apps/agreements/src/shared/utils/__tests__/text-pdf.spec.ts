import { FixedClock } from '@platform/kernel/test-utils';
import { TextPdf } from '../text-pdf.ts';

describe('TextPdf', () => {
  const document = {
    title: 'Evidence (acceptance)',
    createdAt: new FixedClock().now(),
    lines: [
      'Agreement: Términos',
      'Signature: ' + 'a'.repeat(200),
      'Emoji: 🙂',
    ],
  };
  const text = (bytes: Uint8Array): string =>
    Buffer.from(bytes).toString('latin1');

  it('writes a PDF whose cross-reference table points at each object', () => {
    const pdf = text(TextPdf.render(document));
    const xref = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(pdf)?.[1]);
    const entries = pdf
      .slice(xref)
      .split('\n')
      .filter((line) => / 00000 n $/.test(line))
      .map((line) => Number(line.slice(0, 10)));

    expect(pdf.startsWith('%PDF-1.4\n')).toBe(true);
    expect(pdf.slice(xref, xref + 4)).toBe('xref');
    expect(
      entries.map((offset, i) => pdf.startsWith(`${i + 1} 0 obj`, offset)),
    ).toEqual(entries.map(() => true));
  });

  it('gives the same bytes for the same document', () => {
    expect(TextPdf.render(document)).toEqual(TextPdf.render(document));
  });

  it('escapes parentheses, wraps long lines and replaces what Latin-1 cannot write', () => {
    const pdf = text(TextPdf.render(document));

    expect(pdf).toContain('(Evidence \\(acceptance\\)) Tj');
    expect(pdf).toContain('(Agreement: Términos) Tj');
    expect(pdf).toContain(`(${'a'.repeat(95)}) Tj`);
    expect(pdf).toContain('(Emoji: ?) Tj');
  });

  it('adds pages when the lines do not fit in one', () => {
    const pdf = text(
      TextPdf.render({
        ...document,
        lines: Array.from({ length: 60 }, (_, i) => `line ${i}`),
      }),
    );

    expect(pdf).toContain('/Count 2');
  });
});
