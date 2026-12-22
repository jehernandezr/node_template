import { DomainError } from '@platform/kernel';
import { FilesErrorCode } from '@contracts/files';

/** A files rule that is not met. The HTTP status and the audience come from the contract catalog. */
export class FilesError extends DomainError {
  constructor(
    readonly code: FilesErrorCode,
    message: string = code,
  ) {
    super(message);
  }

  /**
   * The file does not exist in the tenant.
   * @returns The `FILES.FILE.NOT_FOUND` error.
   */
  static notFound(): FilesError {
    return new FilesError(FilesErrorCode.FileNotFound);
  }

  /**
   * The file has no accepted upload.
   * @returns The `FILES.FILE.NOT_READY` error.
   */
  static notReady(): FilesError {
    return new FilesError(FilesErrorCode.FileNotReady);
  }

  /**
   * Nothing was uploaded under the file's key.
   * @returns The `FILES.UPLOAD.MISSING` error.
   */
  static uploadMissing(): FilesError {
    return new FilesError(FilesErrorCode.UploadMissing);
  }

  /**
   * The upload does not have the declared size or type.
   * @returns The `FILES.UPLOAD.MISMATCH` error.
   */
  static uploadMismatch(): FilesError {
    return new FilesError(FilesErrorCode.UploadMismatch);
  }

  /**
   * The file is under a compliance lock that has not ended.
   * @returns The `FILES.FILE.LOCKED` error.
   */
  static locked(): FilesError {
    return new FilesError(FilesErrorCode.FileLocked);
  }

  /**
   * The malware scan found a threat in the upload, or could not check it.
   * @returns The `FILES.UPLOAD.MALWARE` error.
   */
  static uploadMalware(): FilesError {
    return new FilesError(FilesErrorCode.UploadMalware);
  }
}
