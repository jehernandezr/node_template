import { defineErrorCatalog, ErrorSpecs } from '@contracts/platform';
import { FilesErrorCode } from './files-error-code.enum.ts';

/** Catalog of the `@platform/files` codes; the `files` service maps what reaches the client. */
export const filesErrorCatalog = defineErrorCatalog(FilesErrorCode, {
  [FilesErrorCode.InvalidKey]: ErrorSpecs.internal(
    500,
    false,
    'The file storage key is not valid.',
  ),
  [FilesErrorCode.InvalidRequest]: ErrorSpecs.internal(
    500,
    false,
    'The file content type, size or link expiry is not valid.',
  ),
  [FilesErrorCode.StorageFailed]: ErrorSpecs.internal(
    503,
    true,
    'The file storage did not complete the operation.',
  ),
});
