import { Readable } from 'node:stream';
import type { Clock } from '@platform/kernel';
import type { DownloadUrlRequest } from './download-url-request.ts';
import type { PartUploadUrlRequest } from './part-upload-url-request.ts';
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
  private readonly uploads = new Map<
    string,
    {
      readonly key: string;
      readonly contentType: string;
      readonly parts: Map<number, Uint8Array>;
    }
  >();
  private readonly locks = new Map<string, Date>();
  private nextUpload = 0;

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

  override async putLocked(
    key: string,
    body: Uint8Array,
    contentType: string,
    sha256: string,
    retainUntil: Date,
  ): Promise<void> {
    await this.put(key, body, contentType, sha256);
    this.locks.set(FileKeys.key(key), retainUntil);
  }

  /**
   * When the lock of an object ends.
   * @param key Storage key.
   * @returns The end of its lock, or `null` when it is not locked.
   */
  lockedUntil(key: string): Date | null {
    return this.locks.get(FileKeys.key(key)) ?? null;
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

  /**
   * The keys stored under a prefix, in order.
   * @param prefix Key prefix.
   * @returns The keys.
   */
  keys(prefix: string): string[] {
    return [...this.objects.keys()]
      .filter((key) => key.startsWith(prefix))
      .sort();
  }

  override async delete(key: string): Promise<void> {
    this.objects.delete(FileKeys.key(key));
    this.locks.delete(FileKeys.key(key));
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

  override async startMultipartUpload(
    key: string,
    contentType: string,
  ): Promise<string> {
    this.nextUpload += 1;
    const uploadId = `upload-${this.nextUpload}`;
    this.uploads.set(uploadId, {
      key: FileKeys.key(key),
      contentType: FileKeys.contentType(contentType),
      parts: new Map(),
    });
    return uploadId;
  }

  override async createPartUploadUrl(
    key: string,
    request: PartUploadUrlRequest,
  ): Promise<SignedUrl> {
    FileKeys.part(request);
    return this.links.sign({
      purpose: ServedLinkPurpose.UploadPart,
      key: FileKeys.key(key),
      expiresAtMs: this.clock.now().getTime() + request.expiresInMs,
      size: request.size,
      uploadId: request.uploadId,
      partNumber: request.partNumber,
    });
  }

  override async putPart(
    key: string,
    uploadId: string,
    partNumber: number,
    body: Uint8Array,
  ): Promise<void> {
    const upload = this.uploads.get(FileKeys.uploadId(uploadId));
    if (upload === undefined || upload.key !== FileKeys.key(key)) {
      throw new InvalidFileRequestError('unknown multipart upload');
    }
    upload.parts.set(partNumber, Uint8Array.from(body));
  }

  override async completeMultipartUpload(
    key: string,
    uploadId: string,
    partCount: number,
  ): Promise<boolean> {
    const upload = this.uploads.get(FileKeys.uploadId(uploadId));
    if (upload === undefined || upload.key !== FileKeys.key(key)) {
      return false;
    }
    const parts: Uint8Array[] = [];
    for (let number = 1; number <= partCount; number += 1) {
      const part = upload.parts.get(number);
      if (part === undefined) {
        return false;
      }
      parts.push(part);
    }
    this.objects.set(upload.key, {
      bytes: Buffer.concat(parts),
      contentType: upload.contentType,
    });
    this.uploads.delete(uploadId);
    return true;
  }

  override async abortMultipartUpload(
    key: string,
    uploadId: string,
  ): Promise<void> {
    FileKeys.key(key);
    this.uploads.delete(FileKeys.uploadId(uploadId));
  }
}
