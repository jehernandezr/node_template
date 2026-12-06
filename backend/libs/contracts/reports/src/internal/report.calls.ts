import { Compensation, defineCall } from '@contracts/platform';
import { ReportsCall } from '../enums/identifiers.enum.ts';
import {
  EraseReportsUserInputSchema,
  EraseReportsUserResultSchema,
  RestoreReportsUserInputSchema,
  RestoreReportsUserResultSchema,
} from '../schemas/report.schema.ts';

/**
 * Hides a user as requester of the runs: the runs show the erased requester from now on, and the purge job replaces
 * it in the rows once the grace period ends. `RestoreReportsUserDataCall` undoes it before the purge.
 */
export const EraseReportsUserDataCall = defineCall({
  id: ReportsCall.EraseUserData,
  input: EraseReportsUserInputSchema,
  output: EraseReportsUserResultSchema,
  idempotent: true,
  compensatedBy: ReportsCall.RestoreUserData,
  timeoutMs: 6_000,
  description:
    'Hides the user as requester of the runs until the purge replaces it.',
});

/** Shows a requester that `EraseReportsUserDataCall` hid, as long as the purge has not replaced it yet. */
export const RestoreReportsUserDataCall = defineCall({
  id: ReportsCall.RestoreUserData,
  input: RestoreReportsUserInputSchema,
  output: RestoreReportsUserResultSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'Only runs as the compensation of the erase: it shows the requester again and there is nothing left to undo.',
  timeoutMs: 6_000,
  description: 'Shows again the requester the erase hid, before the purge.',
});
