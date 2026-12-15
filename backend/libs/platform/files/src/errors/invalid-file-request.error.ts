import { FilesError } from './files-error.ts';
import { FilesErrorCode } from './files-error-code.enum.ts';

/** A content type, size or expiry outside what the storage accepts. */
export class InvalidFileRequestError extends FilesError {
  override readonly code = FilesErrorCode.InvalidRequest;

  constructor(reason: string) {
    super(`Invalid file request: ${reason}`);
  }
}
