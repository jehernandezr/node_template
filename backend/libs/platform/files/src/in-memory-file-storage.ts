import { Readable } from 'node:stream';
import type { Clock } from '@platform/kernel';
import type { DownloadUrlRequest } from './download-url-request.ts';
import { InvalidFileRequestError } from './errors/invalid-file-request.error.ts';
import { FileKeys } from './file-keys.ts';
import { FileStorage } from './file-storage.ts';
import { ServedLinkPurpose } from './served-link-purpose.enum.ts';
import type { ServedLinks } from './served-links.ts';
import type { SignedUrl } from './signed-url.ts';
import type { StoredFile } from './stored-file.ts';
import type { StoredFileHead } from './stored-file-head.ts';
import type { UploadUrlRequest } from './upload-url-request.ts';

/**
 * `FileStorage` in process memory, for `local` and tests. Its links point to the
 * `files` service through `ServedLinks`, which writes and reads this storage.
 */
export class InMemoryFileStorage extends FileStorage {
  private readonly objects = new Map<
    string,
    {
      readonly bytes: Uint8Array;
      readonly contentType: string;
      readonly sha256?: string;
    }
  >();

  constructor(
    private readonly links: ServedLinks,
    private readonly clock: Clock,
  ) {
    super();
  }

  override async put(
    key: string,
    body: Uint8Array,
    contentType: string,
    sha256?: string,
  ): Promise<void> {
    if (sha256 !== undefined && FileKeys.sha256Of(body) !== sha256) {
      throw new InvalidFileRequestError('the bytes do not match sha256');
    }
    this.objects.set(FileKeys.key(key), {
      bytes: Uint8Array.from(body),
      contentType: FileKeys.contentType(contentType),
      ...(sha256 === undefined ? {} : { sha256 }),
    });
  }

  override async get(key: string): Promise<StoredFile | null> {
    const head = await this.head(key);
    const object = this.objects.get(key);
    if (head === null || object === undefined) {
      return null;
    }
    return { head, body: Readable.from([Buffer.from(object.bytes)]) };
  }

  override async head(key: string): Promise<StoredFileHead | null> {
    const object = this.objects.get(FileKeys.key(key));
    return object === undefined
      ? null
      : {
          key,
          size: object.bytes.length,
          contentType: object.contentType,
          ...(object.sha256 === undefined ? {} : { sha256: object.sha256 }),
        };
  }

  override async delete(key: string): Promise<void> {
    this.objects.delete(FileKeys.key(key));
  }

  override async createUploadUrl(
    key: string,
    request: UploadUrlRequest,
  ): Promise<SignedUrl> {
    FileKeys.upload(request);
    return this.links.sign({
      purpose: ServedLinkPurpose.Upload,
      key: FileKeys.key(key),
      expiresAtMs: this.clock.now().getTime() + request.expiresInMs,
      contentType: request.contentType,
      size: request.size,
      ...(request.sha256 === undefined ? {} : { sha256: request.sha256 }),
    });
  }

  override async createDownloadUrl(
    key: string,
    request: DownloadUrlRequest,
  ): Promise<SignedUrl> {
    FileKeys.download(request);
    return this.links.sign({
      purpose: ServedLinkPurpose.Download,
      key: FileKeys.key(key),
      expiresAtMs: this.clock.now().getTime() + request.expiresInMs,
      contentDisposition: FileKeys.contentDisposition(request.downloadName),
    });
  }
}
