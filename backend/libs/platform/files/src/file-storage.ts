import type { DownloadUrlRequest } from './download-url-request.ts';
import type { PartUploadUrlRequest } from './part-upload-url-request.ts';
import type { SignedUrl } from './signed-url.ts';
import type { StoredFile } from './stored-file.ts';
import type { StoredFileHead } from './stored-file-head.ts';
import type { UploadUrlRequest } from './upload-url-request.ts';

/**
 * Object storage for user files. Keys are validated with `FileKeys`; an adapter
 * wraps provider failures in `FileStorageFailedError`. Clients upload and
 * download through signed links, so the bytes do not pass through the service. A
 * file too large for one link goes up in parts: `startMultipartUpload`, one
 * `createPartUploadUrl` per part, then `completeMultipartUpload` joins them.
 */
export abstract class FileStorage {
  /**
   * Writes an object, replacing any object with the same key.
   * @param key Storage key.
   * @param body Content.
   * @param contentType Media type.
   * @param sha256 Base64 SHA-256 the storage checks against the body and keeps.
   */
  abstract put(
    key: string,
    body: Uint8Array,
    contentType: string,
    sha256?: string,
  ): Promise<void>;

  /**
   * Writes an object nobody can delete or overwrite until a date, not even the account's root: S3 object lock in
   * compliance mode. The bucket needs object lock enabled.
   * @param key Storage key.
   * @param body Content.
   * @param contentType Media type.
   * @param sha256 Base64 SHA-256 the storage checks against the body and keeps.
   * @param retainUntil End of the lock.
   */
  abstract putLocked(
    key: string,
    body: Uint8Array,
    contentType: string,
    sha256: string,
    retainUntil: Date,
  ): Promise<void>;

  /**
   * Reads an object.
   * @param key Storage key.
   * @returns The object, or `null` if it does not exist.
   */
  abstract get(key: string): Promise<StoredFile | null>;

  /**
   * Reads the size and media type of an object without its bytes.
   * @param key Storage key.
   * @returns The head, or `null` if it does not exist.
   */
  abstract head(key: string): Promise<StoredFileHead | null>;

  /**
   * Deletes an object. Deleting a missing object succeeds.
   * @param key Storage key.
   */
  abstract delete(key: string): Promise<void>;

  /**
   * Creates a link that lets a client upload one object directly with `PUT`.
   * @param key Storage key the object is written to.
   * @param request Media type, size and lifetime the upload must match.
   * @returns The link with the headers the client must send.
   */
  abstract createUploadUrl(
    key: string,
    request: UploadUrlRequest,
  ): Promise<SignedUrl>;

  /**
   * Creates a link that lets a client download one object directly.
   * @param key Storage key.
   * @param request Lifetime and optional download name.
   * @returns The link.
   */
  abstract createDownloadUrl(
    key: string,
    request: DownloadUrlRequest,
  ): Promise<SignedUrl>;

  /**
   * Opens a multipart upload whose object gets the given media type once completed.
   * @param key Storage key the object is written to.
   * @param contentType Media type of the object.
   * @returns Id of the upload, needed by the other multipart operations.
   */
  abstract startMultipartUpload(
    key: string,
    contentType: string,
  ): Promise<string>;

  /**
   * Creates a link that lets a client upload one part directly with `PUT`.
   * @param key Storage key of the multipart upload.
   * @param request Upload id, part number, exact size and lifetime.
   * @returns The link with the headers the client must send.
   */
  abstract createPartUploadUrl(
    key: string,
    request: PartUploadUrlRequest,
  ): Promise<SignedUrl>;

  /**
   * Writes one part of a multipart upload, replacing a part with the same number.
   * @param key Storage key of the multipart upload.
   * @param uploadId Id of the upload.
   * @param partNumber Position of the part, from 1.
   * @param body Content of the part.
   */
  abstract putPart(
    key: string,
    uploadId: string,
    partNumber: number,
    body: Uint8Array,
  ): Promise<void>;

  /**
   * Joins parts 1 to `partCount` into the object, in order. While one of them is missing the upload stays open and
   * nothing is written.
   * @param key Storage key of the multipart upload.
   * @param uploadId Id of the upload.
   * @param partCount Number of parts the object has.
   * @returns `true` once the object is written; `false` when a part is missing or the upload does not exist.
   */
  abstract completeMultipartUpload(
    key: string,
    uploadId: string,
    partCount: number,
  ): Promise<boolean>;

  /**
   * Drops a multipart upload and its parts. Aborting a completed or unknown upload succeeds.
   * @param key Storage key of the multipart upload.
   * @param uploadId Id of the upload.
   */
  abstract abortMultipartUpload(key: string, uploadId: string): Promise<void>;
}
