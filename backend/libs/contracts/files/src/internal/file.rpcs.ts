import { Compensation, defineRpc } from '@contracts/platform';
import { FilesRpc } from '../enums/identifiers.enum.ts';
import {
  EraseFilesUserInputSchema,
  EraseFilesUserResultSchema,
  RestoreFilesUserInputSchema,
  RestoreFilesUserResultSchema,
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
