/** The `Content-Transfer-Encoding` values of a MIME entity, in lowercase. */
export enum MimeTransferEncoding {
  SevenBit = '7bit',
  Base64 = 'base64',
  QuotedPrintable = 'quoted-printable',
}

/** One MIME entity: its headers by lowercase name and its undecoded body. */
interface MimeEntity {
  readonly headers: ReadonlyMap<string, string>;
  readonly body: string;
}

/**
 * Reads the plain-text body of a raw MIME message: the first `text/plain` entity, inside nested multiparts too,
 * decoded from base64, quoted-printable, 7bit or 8bit. Covers the messages a mail service sends, not every edge
 * of RFC 2045.
 */
export class MimePlainText {
  private static readonly PLAIN_TEXT = 'text/plain';
  private static readonly MULTIPART = 'multipart/';
  private static readonly DEFAULT_CHARSET = 'utf-8';
  private static readonly HEADER_BREAK = /\r?\n\r?\n/;
  private static readonly LEADING_BREAK = /^\r?\n/;
  private static readonly TRAILING_BREAK = /\r?\n$/;
  private static readonly LATIN1_CHARSETS: ReadonlySet<string> = new Set([
    'iso-8859-1',
    'latin1',
    'us-ascii',
  ]);

  /**
   * Finds and decodes the plain-text body.
   * @param raw The raw message, headers included.
   * @returns The text with `\n` line breaks, or `null` when the message has no `text/plain` entity.
   */
  static read(raw: string): string | null {
    const entity = MimePlainText.entityOf(raw);
    const type = entity.headers.get('content-type') ?? MimePlainText.PLAIN_TEXT;
    const mediaType = type.split(';')[0]?.trim().toLowerCase() ?? '';
    if (mediaType.startsWith(MimePlainText.MULTIPART)) {
      const boundary = MimePlainText.parameterOf(type, 'boundary');
      return boundary === null
        ? null
        : MimePlainText.firstTextOf(entity.body, boundary);
    }
    if (mediaType !== MimePlainText.PLAIN_TEXT) return null;
    const charset =
      MimePlainText.parameterOf(type, 'charset') ??
      MimePlainText.DEFAULT_CHARSET;
    const encoding =
      entity.headers.get('content-transfer-encoding')?.trim().toLowerCase() ??
      MimeTransferEncoding.SevenBit;
    return MimePlainText.decode(entity.body, encoding, charset).replace(
      /\r\n/g,
      '\n',
    );
  }

  private static firstTextOf(body: string, boundary: string): string | null {
    for (const part of MimePlainText.partsOf(body, boundary)) {
      const text = MimePlainText.read(part);
      if (text !== null) return text;
    }
    return null;
  }

  private static entityOf(raw: string): MimeEntity {
    if (MimePlainText.LEADING_BREAK.test(raw)) {
      return {
        headers: new Map(),
        body: raw.replace(MimePlainText.LEADING_BREAK, ''),
      };
    }
    const split = MimePlainText.HEADER_BREAK.exec(raw);
    const head = split === null ? raw : raw.slice(0, split.index);
    const body = split === null ? '' : raw.slice(split.index + split[0].length);
    return { headers: MimePlainText.headersOf(head), body };
  }

  private static headersOf(head: string): ReadonlyMap<string, string> {
    const headers = new Map<string, string>();
    for (const line of head.replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/)) {
      const colon = line.indexOf(':');
      if (colon > 0) {
        headers.set(
          line.slice(0, colon).trim().toLowerCase(),
          line.slice(colon + 1).trim(),
        );
      }
    }
    return headers;
  }

  private static parameterOf(header: string, name: string): string | null {
    const match = new RegExp(
      `;\\s*${name}\\s*=\\s*(?:"([^"]*)"|([^;\\s]+))`,
      'i',
    ).exec(header);
    return match === null ? null : (match[1] ?? match[2] ?? null);
  }

  private static partsOf(body: string, boundary: string): string[] {
    const parts: string[] = [];
    for (const segment of body.split(`--${boundary}`).slice(1)) {
      if (segment.startsWith('--')) break;
      parts.push(
        segment
          .replace(MimePlainText.LEADING_BREAK, '')
          .replace(MimePlainText.TRAILING_BREAK, ''),
      );
    }
    return parts;
  }

  private static decode(
    body: string,
    encoding: string,
    charset: string,
  ): string {
    const textEncoding = MimePlainText.LATIN1_CHARSETS.has(
      charset.toLowerCase(),
    )
      ? 'latin1'
      : 'utf8';
    if (encoding === MimeTransferEncoding.Base64) {
      return Buffer.from(body.replace(/\s+/g, ''), 'base64').toString(
        textEncoding,
      );
    }
    if (encoding === MimeTransferEncoding.QuotedPrintable) {
      const bytes = body
        .replace(/=\r?\n/g, '')
        .replace(/=([0-9A-Fa-f]{2})/g, (_match, hex: string) =>
          String.fromCharCode(parseInt(hex, 16)),
        );
      return Buffer.from(bytes, 'latin1').toString(textEncoding);
    }
    return body;
  }
}
