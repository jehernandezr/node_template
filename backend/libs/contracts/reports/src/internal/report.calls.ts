import { Compensation, defineCall } from '@contracts/platform';
import { ReportsCall } from '../enums/identifiers.enum.js';
import {
  EraseReportsUserInputSchema,
  EraseReportsUserResultSchema,
  RestoreReportsUserInputSchema,
  RestoreReportsUserResultSchema,
} from '../schemas/report.schema.js';

/**
 * Replaces the requester of the user's reports runs and answers with the run ids it changed, which
 * `RestoreReportsUserDataCall` uses to undo it.
 */
export const EraseReportsUserDataCall = defineCall({
  id: ReportsCall.EraseUserData,
  input: EraseReportsUserInputSchema,
  output: EraseReportsUserResultSchema,
  idempotent: true,
  compensatedBy: ReportsCall.RestoreUserData,
  timeoutMs: 6_000,
  description:
    'Replaces the user as requester of the runs and returns the run ids it changed.',
});

/** Gives a user back the runs that `EraseReportsUserDataCall` took away. */
export const RestoreReportsUserDataCall = defineCall({
  id: ReportsCall.RestoreUserData,
  input: RestoreReportsUserInputSchema,
  output: RestoreReportsUserResultSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'Only runs as the compensation of the erase: it gives the runs back and there is nothing left to undo.',
  timeoutMs: 6_000,
  description:
    'Puts the user back as requester of the runs an erase changed, where the erased requester still stands.',
});
