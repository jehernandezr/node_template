import { DurationMs } from '@platform/kernel';
import { FixedClock } from '@platform/kernel/test-utils';
import { InvalidFileKeyError } from '../../errors/invalid-file-key.error.ts';
import { InvalidFileRequestError } from '../../errors/invalid-file-request.error.ts';
import { FileKeys } from '../../file-keys.ts';
import type { FileStorage } from '../../file-storage.ts';
import type { SignedUrl } from '../../signed-url.ts';
import type { LinkResponse } from './link-response.ts';

/** Smallest part but the last that S3 accepts in a multipart upload: 5 MiB. */
const MIN_PART_BYTES = 5 * 1024 * 1024;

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

    it('reads back an object it locked, with its checksum', async () => {
      const sha256 = FileKeys.sha256Of(bytes);

      await subject.storage.putLocked(
        't1/files/locked.txt',
        bytes,
        'text/plain',
        sha256,
        new Date(new FixedClock().now().getTime() + DurationMs.Day),
      );
      const head = await subject.storage.head('t1/files/locked.txt');

      expect(head).toMatchObject({ size: bytes.length, sha256 });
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

    describe('multipart upload', () => {
      const firstPart = new Uint8Array(MIN_PART_BYTES).fill(7);
      const lastPart = new TextEncoder().encode('the end');

      const uploadPart = async (
        uploadId: string,
        partNumber: number,
        part: Uint8Array,
      ) => {
        const link = await subject.storage.createPartUploadUrl('t1/big.bin', {
          uploadId,
          partNumber,
          size: part.length,
          expiresInMs: DurationMs.Minute,
        });
        expect(link.method).toBe('PUT');
        const response = await subject.links.follow(link, part);
        expect(response.status).toBeLessThan(300);
      };

      it('joins the parts a client uploads through part links, in order', async () => {
        const uploadId = await subject.storage.startMultipartUpload(
          't1/big.bin',
          'application/octet-stream',
        );
        await uploadPart(uploadId, 2, lastPart);
        await uploadPart(uploadId, 1, firstPart);

        await expect(
          subject.storage.completeMultipartUpload('t1/big.bin', uploadId, 2),
        ).resolves.toBe(true);

        const stored = await subject.storage.get('t1/big.bin');
        if (stored === null) {
          throw new Error('the object was not stored');
        }
        expect(stored.head).toMatchObject({
          key: 't1/big.bin',
          size: firstPart.length + lastPart.length,
          contentType: 'application/octet-stream',
        });
        expect(Buffer.concat(await stored.body.toArray())).toEqual(
          Buffer.concat([firstPart, lastPart]),
        );
      });

      it('leaves the upload open while a part is missing', async () => {
        const uploadId = await subject.storage.startMultipartUpload(
          't1/big.bin',
          'application/octet-stream',
        );
        await uploadPart(uploadId, 1, firstPart);

        await expect(
          subject.storage.completeMultipartUpload('t1/big.bin', uploadId, 2),
        ).resolves.toBe(false);
        await expect(subject.storage.head('t1/big.bin')).resolves.toBeNull();

        await uploadPart(uploadId, 2, lastPart);
        await expect(
          subject.storage.completeMultipartUpload('t1/big.bin', uploadId, 2),
        ).resolves.toBe(true);
      });

      it('drops the parts of an aborted upload, and aborting again succeeds', async () => {
        const uploadId = await subject.storage.startMultipartUpload(
          't1/big.bin',
          'application/octet-stream',
        );
        await uploadPart(uploadId, 1, lastPart);

        await subject.storage.abortMultipartUpload('t1/big.bin', uploadId);
        await subject.storage.abortMultipartUpload('t1/big.bin', uploadId);

        await expect(
          subject.storage.completeMultipartUpload('t1/big.bin', uploadId, 1),
        ).resolves.toBe(false);
        await expect(subject.storage.head('t1/big.bin')).resolves.toBeNull();
      });

      it('rejects a part link out of range', async () => {
        await expect(
          subject.storage.createPartUploadUrl('t1/big.bin', {
            uploadId: 'any',
            partNumber: 0,
            size: 1,
            expiresInMs: DurationMs.Minute,
          }),
        ).rejects.toBeInstanceOf(InvalidFileRequestError);
      });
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
