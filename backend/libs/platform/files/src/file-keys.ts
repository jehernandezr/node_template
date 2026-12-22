import { createHash } from 'node:crypto';
import { DurationMs } from '@platform/kernel';
import { InvalidFileKeyError } from './errors/invalid-file-key.error.ts';
import { InvalidFileRequestError } from './errors/invalid-file-request.error.ts';
import type { DownloadUrlRequest } from './download-url-request.ts';
import type { PartUploadUrlRequest } from './part-upload-url-request.ts';
import type { UploadUrlRequest } from './upload-url-request.ts';

/** Rules every `FileStorage` adapter applies to keys and link requests before calling the provider. */
export class FileKeys {
  /** Longest key, the S3 limit in bytes for ASCII keys. */
  static readonly MAX_KEY_LENGTH = 1024;

  /** Longest link lifetime, the limit of an S3 presigned URL: seven days. */
  static readonly MAX_URL_TTL_MS = 7 * DurationMs.Day;

  /** Most parts a multipart upload may have, as S3 allows. */
  static readonly MAX_PARTS = 10_000;

  /** Characters S3 documents as safe in a key, plus `/` as the separator. */
  static readonly KEY_PATTERN = /^[A-Za-z0-9!_.*'()\-/]+$/;

  /** `type/subtype` with optional parameters, as in `Content-Type`. */
  static readonly CONTENT_TYPE_PATTERN =
    /^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*(;\s*[a-z0-9-]+=[A-Za-z0-9._-]+)*$/i;

  /** Standard base64 of a 32-byte SHA-256 digest, with its padding. */
  static readonly SHA256 = /^[A-Za-z0-9+/]{42}[AEIMQUYcgkosw048]=$/;

  /**
   * Checks a storage key.
   * @param key Key to check.
   * @returns The same key.
   * @throws InvalidFileKeyError if it is empty, too long, starts or ends with `/`, has an empty, `.` or `..` segment, or a character outside `KEY_PATTERN`.
   */
  static key(key: string): string {
    if (key.length === 0 || key.length > FileKeys.MAX_KEY_LENGTH) {
      throw new InvalidFileKeyError('length out of range');
    }
    if (!FileKeys.KEY_PATTERN.test(key)) {
      throw new InvalidFileKeyError('character outside the safe set');
    }
    if (
      key
        .split('/')
        .some(
          (segment) => segment === '' || segment === '.' || segment === '..',
        )
    ) {
      throw new InvalidFileKeyError('empty or relative segment');
    }
    return key;
  }

  /**
   * Checks a media type.
   * @param contentType Value of `Content-Type`.
   * @returns The same value.
   * @throws InvalidFileRequestError if it is not `type/subtype` with optional parameters.
   */
  static contentType(contentType: string): string {
    if (
      contentType.length > 255 ||
      !FileKeys.CONTENT_TYPE_PATTERN.test(contentType)
    ) {
      throw new InvalidFileRequestError('malformed content type');
    }
    return contentType;
  }

  /**
   * Checks an upload link request.
   * @param request Media type, size and lifetime.
   * @returns The same request.
   * @throws InvalidFileRequestError if the type is malformed, the size is not a non-negative safe integer, the lifetime is out of range or the checksum is not a base64 SHA-256.
   */
  static upload(request: UploadUrlRequest): UploadUrlRequest {
    FileKeys.contentType(request.contentType);
    if (!Number.isSafeInteger(request.size) || request.size < 0) {
      throw new InvalidFileRequestError('size out of range');
    }
    FileKeys.ttl(request.expiresInMs);
    if (request.sha256 !== undefined) {
      FileKeys.sha256(request.sha256);
    }
    return request;
  }

  /**
   * Checks the link request of one part of a multipart upload.
   * @param request Upload id, part number, size and lifetime.
   * @returns The same request.
   * @throws InvalidFileRequestError if the upload id is empty or too long, the part number is outside 1 to
   *   `MAX_PARTS`, the size is not a non-negative safe integer or the lifetime is out of range.
   */
  static part(request: PartUploadUrlRequest): PartUploadUrlRequest {
    FileKeys.uploadId(request.uploadId);
    if (
      !Number.isInteger(request.partNumber) ||
      request.partNumber < 1 ||
      request.partNumber > FileKeys.MAX_PARTS
    ) {
      throw new InvalidFileRequestError('part number out of range');
    }
    if (!Number.isSafeInteger(request.size) || request.size < 0) {
      throw new InvalidFileRequestError('size out of range');
    }
    FileKeys.ttl(request.expiresInMs);
    return request;
  }

  /**
   * Checks the id a storage gave a multipart upload.
   * @param uploadId Upload id.
   * @returns The same id.
   * @throws InvalidFileRequestError if it is empty or longer than `MAX_KEY_LENGTH`.
   */
  static uploadId(uploadId: string): string {
    if (uploadId.length === 0 || uploadId.length > FileKeys.MAX_KEY_LENGTH) {
      throw new InvalidFileRequestError('malformed upload id');
    }
    return uploadId;
  }

  /**
   * Checks a base64 SHA-256 digest.
   * @param sha256 Digest to check.
   * @returns The same digest.
   * @throws InvalidFileRequestError if it is not the base64 of 32 bytes.
   */
  static sha256(sha256: string): string {
    if (!FileKeys.SHA256.test(sha256)) {
      throw new InvalidFileRequestError('sha256 is not a base64 SHA-256');
    }
    return sha256;
  }

  /**
   * The base64 SHA-256 of some bytes, as the storages and the `x-amz-checksum-sha256` header carry it.
   * @param bytes Content.
   * @returns The digest.
   */
  static sha256Of(bytes: Uint8Array): string {
    return createHash('sha256').update(bytes).digest('base64');
  }

  /**
   * Checks a download link request.
   * @param request Lifetime and optional download name.
   * @returns The same request.
   * @throws InvalidFileRequestError if the lifetime is out of range or the name is empty, too long or has control characters or quotes.
   */
  static download(request: DownloadUrlRequest): DownloadUrlRequest {
    FileKeys.ttl(request.expiresInMs);
    const name = request.downloadName;
    if (
      name !== undefined &&
      (name.length === 0 || name.length > 255 || /["\\\p{Cc}]/u.test(name))
    ) {
      throw new InvalidFileRequestError('invalid download name');
    }
    return request;
  }

  /**
   * `Content-Disposition` for a download: inline without a name, attachment with
   * the name encoded as RFC 6266 and RFC 8187 require.
   * @param downloadName Name the browser saves the file as.
   * @returns The header value.
   */
  static contentDisposition(downloadName: string | undefined): string {
    if (downloadName === undefined) {
      return 'inline';
    }
    const ascii = downloadName.replace(/[^\x20-\x7e]/g, '_');
    return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(downloadName)}`;
  }

  private static ttl(expiresInMs: number): void {
    if (
      !Number.isInteger(expiresInMs) ||
      expiresInMs < DurationMs.Second ||
      expiresInMs > FileKeys.MAX_URL_TTL_MS
    ) {
      throw new InvalidFileRequestError('link lifetime out of range');
    }
  }
}
