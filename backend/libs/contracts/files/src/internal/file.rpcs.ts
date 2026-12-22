import { Compensation, defineRpc } from '@contracts/platform';
import { FilesRpc } from '../enums/identifiers.enum.ts';
import {
  EraseFilesUserInputSchema,
  EraseFilesUserResultSchema,
  RestoreFilesUserInputSchema,
  RestoreFilesUserResultSchema,
  StoreDocumentInputSchema,
  StoredFileViewSchema,
} from '../schemas/file.schema.ts';

/**
 * Hides a user as the uploader of the files: the files show the erased uploader from now on, and the purge job
 * anonymizes the rows once the grace period ends. The files belong to their tenant and are kept.
 * `RestoreFilesUserDataRpc` undoes it before the purge.
 */
export const EraseFilesUserDataRpc = defineRpc({
  id: FilesRpc.EraseUserData,
  input: EraseFilesUserInputSchema,
  output: EraseFilesUserResultSchema,
  idempotent: true,
  compensatedBy: FilesRpc.RestoreUserData,
  errors: [],
  timeoutMs: 6_000,
  description:
    'Hides the user as uploader of the files until the purge anonymizes it. The files are kept.',
});

/** Shows a user that `EraseFilesUserDataRpc` hid, as long as the purge has not anonymized it yet. */
export const RestoreFilesUserDataRpc = defineRpc({
  id: FilesRpc.RestoreUserData,
  input: RestoreFilesUserInputSchema,
  output: RestoreFilesUserResultSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'Only runs as the compensation of the erase: it shows the user again and there is nothing left to undo.',
  errors: [],
  timeoutMs: 6_000,
  description: 'Shows again the uploader the erase hid, before the purge.',
});

/**
 * Stores a document another service generated, already ready, in the tenant's files under an S3 compliance lock:
 * nobody, not even the account's root, deletes or overwrites it before its lock ends, given in days or by kind of
 * record, and its retention deletes it then. The bytes come from a service, not from a client, so they skip the malware
 * scan.
 */
export const StoreDocumentRpc = defineRpc({
  id: FilesRpc.StoreDocument,
  input: StoreDocumentInputSchema,
  output: StoredFileViewSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'The document is locked so that nobody can delete it before its lock ends: there is nothing a compensation could undo.',
  errors: [],
  timeoutMs: 6_000,
  description:
    'Stores a generated document, ready and under a compliance lock, in the files of the tenant.',
});
