import { defineErrorCatalog, ErrorSpecs } from '@contracts/platform';
import { FilesErrorCode as C } from '../enums/identifiers.enum.ts';

const pub = ErrorSpecs.pub;

/** Catalog of the files codes. */
export const filesErrorCatalog = defineErrorCatalog(C, {
  [C.FileNotFound]: pub(
    404,
    false,
    'The file does not exist in the active tenant.',
  ),
  [C.FileNotReady]: pub(
    409,
    false,
    'The file has no accepted upload yet, or it was rejected.',
  ),
  [C.UploadMissing]: pub(
    409,
    false,
    'Nothing was uploaded to the upload link yet, or a part of a multipart upload is still missing.',
  ),
  [C.UploadMismatch]: pub(
    422,
    false,
    'The uploaded bytes do not have the declared size or media type; the file is rejected.',
  ),
  [C.FileLocked]: pub(
    409,
    false,
    'The file is a document under a compliance lock; nobody can delete it before the lock ends.',
  ),
  [C.UploadMalware]: pub(
    422,
    false,
    'The malware scan found a threat in the uploaded bytes, or could not check them; the file is rejected.',
  ),
});
