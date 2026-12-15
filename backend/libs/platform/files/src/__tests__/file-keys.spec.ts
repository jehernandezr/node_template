import { DurationMs } from '@platform/kernel';
import { InvalidFileKeyError } from '../errors/invalid-file-key.error.ts';
import { InvalidFileRequestError } from '../errors/invalid-file-request.error.ts';
import { FileKeys } from '../file-keys.ts';

describe('FileKeys', () => {
  it('accepts safe keys and media types', () => {
    expect(FileKeys.key("t1/2026/a_b-c.(1)!*'.pdf")).toBe(
      "t1/2026/a_b-c.(1)!*'.pdf",
    );
    expect(FileKeys.contentType('text/plain; charset=utf-8')).toBe(
      'text/plain; charset=utf-8',
    );
  });

  it.each([[''], ['a'.repeat(1025)], ['a/./b'], ['a?b'], ['ñ']])(
    'rejects the key %j',
    (key) => {
      expect(() => FileKeys.key(key)).toThrow(InvalidFileKeyError);
    },
  );

  it.each([
    [{ contentType: 'text/plain', size: -1, expiresInMs: DurationMs.Minute }],
    [{ contentType: 'text/plain', size: 1.5, expiresInMs: DurationMs.Minute }],
    [{ contentType: 'text/plain', size: 1, expiresInMs: 999 }],
    [{ contentType: 'text/plain', size: 1, expiresInMs: 8 * DurationMs.Day }],
    [{ contentType: 'plain', size: 1, expiresInMs: DurationMs.Minute }],
  ])('rejects the upload request %j', (request) => {
    expect(() => FileKeys.upload(request)).toThrow(InvalidFileRequestError);
  });

  it.each([[''], ['a"b'], ['a\nb'], ['x'.repeat(256)]])(
    'rejects the download name %j',
    (downloadName) => {
      expect(() =>
        FileKeys.download({ expiresInMs: DurationMs.Minute, downloadName }),
      ).toThrow(InvalidFileRequestError);
    },
  );

  it('builds Content-Disposition with an ASCII fallback and the UTF-8 name', () => {
    expect(FileKeys.contentDisposition(undefined)).toBe('inline');
    expect(FileKeys.contentDisposition('extracto año.pdf')).toBe(
      `attachment; filename="extracto a_o.pdf"; filename*=UTF-8''extracto%20a%C3%B1o.pdf`,
    );
  });
});
