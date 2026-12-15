import { FilesError } from './files-error.ts';
import { FilesErrorCode } from './files-error-code.enum.ts';

/** A storage key that is empty, too long, absolute, has `..` segments or characters outside the safe set. */
export class InvalidFileKeyError extends FilesError {
  override readonly code = FilesErrorCode.InvalidKey;

  constructor(reason: string) {
    super(`Invalid file key: ${reason}`);
  }
}
