import { defineErrorCatalog, ErrorSpecs } from '@contracts/platform';
import { SchedulingErrorCode } from './scheduling-error-code.enum.ts';

/** Catalog of the `@platform/scheduling` codes; none of them reaches the client. */
export const schedulingErrorCatalog = defineErrorCatalog(SchedulingErrorCode, {
  [SchedulingErrorCode.InvalidSchedule]: ErrorSpecs.internal(
    500,
    false,
    'The schedule of a job is not valid.',
  ),
  [SchedulingErrorCode.InvalidCronExpression]: ErrorSpecs.internal(
    500,
    false,
    'The cron expression of a job is not valid.',
  ),
  [SchedulingErrorCode.DuplicateJob]: ErrorSpecs.internal(
    500,
    false,
    'Two jobs were registered with the same name.',
  ),
  [SchedulingErrorCode.UnknownJob]: ErrorSpecs.internal(
    404,
    false,
    'The requested job is not registered.',
  ),
  [SchedulingErrorCode.LeaseLost]: ErrorSpecs.internal(
    500,
    true,
    'An exclusive job lost its lock while it ran, so its run was aborted.',
  ),
  [SchedulingErrorCode.TaskNotStarted]: ErrorSpecs.internal(
    503,
    true,
    'The task of a long job did not start; the job goes back to the queue.',
  ),
});
