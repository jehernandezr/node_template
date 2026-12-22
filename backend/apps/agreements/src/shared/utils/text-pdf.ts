/** A document of plain lines: a bold title, then the lines in order. */
export interface TextDocument {
  readonly title: string;
  readonly createdAt: Date;
  readonly lines: readonly string[];
}

/**
 * Writes a plain-text PDF 1.4 by hand, on A4 pages, with the standard Helvetica fonts, so no library is needed. The
 * same document always gives the same bytes. Long lines wrap; characters outside Latin-1 become `?`.
 */
export class TextPdf {
  private static readonly WIDTH = 595;
  private static readonly HEIGHT = 842;
  private static readonly MARGIN = 50;
  private static readonly SIZE = 10;
  private static readonly LEADING = 14;
  private static readonly WRAP = 95;
  private static readonly LINES_PER_PAGE = 52;

  /**
   * Lays out the title and the lines on as many A4 pages as they need.
   * @param document Title, creation time and lines.
   * @returns The PDF bytes.
   */
  static render(document: TextDocument): Uint8Array {
    const lines = document.lines.flatMap((line) => TextPdf.wrap(line));
    const pages: string[][] = [];
    for (let i = 0; i === 0 || i < lines.length; i += TextPdf.LINES_PER_PAGE) {
      pages.push(lines.slice(i, i + TextPdf.LINES_PER_PAGE));
    }
    const firstPage = 6;
    const kids = pages.map((_, i) => `${firstPage + i * 2} 0 R`).join(' ');
    const objects = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      `<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`,
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
      `<< /Title (${TextPdf.escape(document.title)}) /CreationDate (${TextPdf.date(document.createdAt)}) >>`,
      ...pages.flatMap((page, i) => {
        const stream = TextPdf.stream(i === 0 ? document.title : null, page);
        return [
          `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${TextPdf.WIDTH} ${TextPdf.HEIGHT}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${firstPage + i * 2 + 1} 0 R >>`,
          `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
        ];
      }),
    ];
    let body = '%PDF-1.4\n';
    const offsets = objects.map((object, i) => {
      const offset = body.length;
      body += `${i + 1} 0 obj\n${object}\nendobj\n`;
      return offset;
    });
    const xref = body.length;
    body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    body += offsets
      .map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`)
      .join('');
    body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return Uint8Array.from(Buffer.from(body, 'latin1'));
  }

  private static stream(
    title: string | null,
    lines: readonly string[],
  ): string {
    const top = TextPdf.HEIGHT - TextPdf.MARGIN;
    const parts = [`BT /F2 ${TextPdf.SIZE} Tf ${TextPdf.LEADING} TL`];
    if (title === null) {
      parts.push(`${TextPdf.MARGIN} ${top} Td`);
    } else {
      parts.push(
        `/F1 14 Tf ${TextPdf.MARGIN} ${top} Td (${TextPdf.escape(title)}) Tj`,
        `/F2 ${TextPdf.SIZE} Tf 0 -28 Td`,
      );
    }
    parts.push(...lines.map((line) => `(${TextPdf.escape(line)}) Tj T*`), 'ET');
    return parts.join('\n');
  }

  private static wrap(line: string): string[] {
    const latin = TextPdf.latin1(line);
    if (latin.length <= TextPdf.WRAP) {
      return [latin];
    }
    const chunks: string[] = [];
    for (let i = 0; i < latin.length; i += TextPdf.WRAP) {
      chunks.push(latin.slice(i, i + TextPdf.WRAP));
    }
    return chunks;
  }

  private static latin1(text: string): string {
    return [...text]
      .map((char) => {
        const code = char.codePointAt(0) ?? 0;
        return code < 0x20 || (code > 0x7e && code < 0xa0) || code > 0xff
          ? '?'
          : char;
      })
      .join('');
  }

  private static escape(text: string): string {
    return TextPdf.latin1(text).replace(/[\\()]/g, (char) => `\\${char}`);
  }

  private static date(at: Date): string {
    const iso = at.toISOString();
    return `D:${iso.slice(0, 4)}${iso.slice(5, 7)}${iso.slice(8, 10)}${iso.slice(11, 13)}${iso.slice(14, 16)}${iso.slice(17, 19)}Z`;
  }
}
