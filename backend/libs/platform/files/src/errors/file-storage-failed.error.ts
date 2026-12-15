import { FilesError } from './files-error.ts';
import { FilesErrorCode } from './files-error-code.enum.ts';

/** The storage provider failed; `retryable` says whether trying again can help. */
export class FileStorageFailedError extends FilesError {
  override readonly code = FilesErrorCode.StorageFailed;

  constructor(operation: string, retryable: boolean, cause: unknown) {
    super(`File storage ${operation} failed`, { retryable, cause });
  }
}
