import { DurationMs } from '@platform/kernel';
import { InvalidFileKeyError } from '../../errors/invalid-file-key.error.ts';
import { InvalidFileRequestError } from '../../errors/invalid-file-request.error.ts';
import { FileKeys } from '../../file-keys.ts';
import type { FileStorage } from '../../file-storage.ts';
import type { SignedUrl } from '../../signed-url.ts';
import type { LinkResponse } from './link-response.ts';

/** Follows a signed link as a client would: `PUT` with the body or `GET`. */
export interface LinkFollower {
  /**
   * Sends the request the link describes.
   * @param link Signed link.
   * @param body Bytes to upload.
   * @param headers Headers that replace those of the link.
   * @returns The response.
   */
  follow(
    link: SignedUrl,
    body?: Uint8Array,
    headers?: Readonly<Record<string, string>>,
  ): Promise<LinkResponse>;
}

/** The adapter under test and the way its links are followed. */
export interface FileStorageSubject {
  readonly storage: FileStorage;
  readonly links: LinkFollower;
}

/** Gives a subject on an empty bucket or store for each test. */
export type FileStorageFactory = () => Promise<FileStorageSubject>;

/** What every `FileStorage` satisfies, whether S3, memory or disk. */
export function runFileStorageContract(
  name: string,
  factory: FileStorageFactory,
): void {
  describe(`${name} (FileStorage contract)`, () => {
    let subject: FileStorageSubject;
    const bytes = new TextEncoder().encode('statement for march');

    beforeEach(async () => {
      subject = await factory();
    });

    it('reads back what it wrote, with its size and type', async () => {
      await subject.storage.put('t1/files/a.txt', bytes, 'text/plain');

      const stored = await subject.storage.get('t1/files/a.txt');

      if (stored === null) {
        throw new Error('the object was not stored');
      }
      expect(stored.head).toEqual({
        key: 't1/files/a.txt',
        size: bytes.length,
        contentType: 'text/plain',
      });
      expect(Buffer.concat(await stored.body.toArray())).toEqual(
        Buffer.from(bytes),
      );
      await expect(subject.storage.head('t1/files/a.txt')).resolves.toEqual(
        stored.head,
      );
    });

    it('answers null for a missing object', async () => {
      await expect(subject.storage.get('t1/missing')).resolves.toBeNull();
      await expect(subject.storage.head('t1/missing')).resolves.toBeNull();
    });

    it('replaces an object written again under the same key', async () => {
      await subject.storage.put('t1/a', bytes, 'text/plain');
      await subject.storage.put('t1/a', new Uint8Array([1, 2]), 'image/png');

      await expect(subject.storage.head('t1/a')).resolves.toEqual({
        key: 't1/a',
        size: 2,
        contentType: 'image/png',
      });
    });

    it('deletes an object, and deleting a missing one succeeds', async () => {
      await subject.storage.put('t1/a', bytes, 'text/plain');

      await subject.storage.delete('t1/a');
      await subject.storage.delete('t1/a');

      await expect(subject.storage.head('t1/a')).resolves.toBeNull();
    });

    it.each([[''], ['/t1/a'], ['t1//a'], ['t1/../a'], ['t1/a/'], ['t1/a b']])(
      'rejects the key %j before calling the provider',
      async (key) => {
        await expect(subject.storage.head(key)).rejects.toBeInstanceOf(
          InvalidFileKeyError,
        );
      },
    );

    it('rejects link requests out of range', async () => {
      await expect(
        subject.storage.createUploadUrl('t1/a', {
          contentType: 'text plain',
          size: 1,
          expiresInMs: DurationMs.Minute,
        }),
      ).rejects.toBeInstanceOf(InvalidFileRequestError);
      await expect(
        subject.storage.createDownloadUrl('t1/a', { expiresInMs: 0 }),
      ).rejects.toBeInstanceOf(InvalidFileRequestError);
    });

    it('stores what a client uploads through an upload link', async () => {
      const link = await subject.storage.createUploadUrl('t1/up.txt', {
        contentType: 'text/plain',
        size: bytes.length,
        expiresInMs: DurationMs.Minute,
      });

      const response = await subject.links.follow(link, bytes);

      expect(link.method).toBe('PUT');
      expect(response.status).toBeLessThan(300);
      await expect(subject.storage.head('t1/up.txt')).resolves.toEqual({
        key: 't1/up.txt',
        size: bytes.length,
        contentType: 'text/plain',
      });
    });

    it('keeps the checksum an upload link signed and gives it back on head', async () => {
      const sha256 = FileKeys.sha256Of(bytes);
      const link = await subject.storage.createUploadUrl('t1/sum.txt', {
        contentType: 'text/plain',
        size: bytes.length,
        expiresInMs: DurationMs.Minute,
        sha256,
      });

      const response = await subject.links.follow(link, bytes);

      expect(response.status).toBeLessThan(300);
      await expect(subject.storage.head('t1/sum.txt')).resolves.toEqual({
        key: 't1/sum.txt',
        size: bytes.length,
        contentType: 'text/plain',
        sha256,
      });
    });

    it('refuses an upload whose bytes do not match the signed checksum', async () => {
      const link = await subject.storage.createUploadUrl('t1/sum.txt', {
        contentType: 'text/plain',
        size: bytes.length,
        expiresInMs: DurationMs.Minute,
        sha256: FileKeys.sha256Of(new TextEncoder().encode('another one')),
      });

      const response = await subject.links.follow(link, bytes);

      expect(response.status).toBeGreaterThanOrEqual(400);
      await expect(subject.storage.head('t1/sum.txt')).resolves.toBeNull();
    });

    it('rejects an upload link with a malformed checksum', async () => {
      await expect(
        subject.storage.createUploadUrl('t1/a', {
          contentType: 'text/plain',
          size: 1,
          expiresInMs: DurationMs.Minute,
          sha256: 'not-a-digest',
        }),
      ).rejects.toBeInstanceOf(InvalidFileRequestError);
    });

    it('refuses an upload with another content type', async () => {
      const link = await subject.storage.createUploadUrl('t1/up.txt', {
        contentType: 'text/plain',
        size: bytes.length,
        expiresInMs: DurationMs.Minute,
      });

      const response = await subject.links.follow(link, bytes, {
        'content-type': 'application/octet-stream',
      });

      expect(response.status).toBeGreaterThanOrEqual(400);
      await expect(subject.storage.head('t1/up.txt')).resolves.toBeNull();
    });

    it('serves the bytes through a download link, as an attachment when named', async () => {
      await subject.storage.put('t1/a.txt', bytes, 'text/plain');
      const link = await subject.storage.createDownloadUrl('t1/a.txt', {
        expiresInMs: DurationMs.Minute,
        downloadName: 'marzo.txt',
      });

      const response = await subject.links.follow(link);

      expect(link.method).toBe('GET');
      expect(response.status).toBe(200);
      expect(Buffer.from(response.body)).toEqual(Buffer.from(bytes));
      expect(response.headers['content-disposition']).toContain(
        'filename="marzo.txt"',
      );
    });
  });
}
