import type { DownloadUrlRequest } from './download-url-request.ts';
import type { SignedUrl } from './signed-url.ts';
import type { StoredFile } from './stored-file.ts';
import type { StoredFileHead } from './stored-file-head.ts';
import type { UploadUrlRequest } from './upload-url-request.ts';

/**
 * Object storage for user files. Keys are validated with `FileKeys`; an adapter
 * wraps provider failures in `FileStorageFailedError`. Clients upload and
 * download through signed links, so the bytes do not pass through the service.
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
}
