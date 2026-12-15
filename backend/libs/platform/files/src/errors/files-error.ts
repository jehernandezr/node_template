import { PlatformError } from '@platform/kernel';
import type { FilesErrorCode } from './files-error-code.enum.ts';

/**
 * Base of the `@platform/files` errors. Messages name the operation, never the
 * file key or its content, because both may carry personal data.
 */
export abstract class FilesError extends PlatformError {
  abstract override readonly code: FilesErrorCode;
}
