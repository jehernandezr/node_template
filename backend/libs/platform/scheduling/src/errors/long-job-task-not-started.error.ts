import { PlatformError } from '@platform/kernel';
import { SchedulingErrorCode } from './scheduling-error-code.enum.ts';

/** The platform refused to start the task of a long job, for example for lack of capacity. */
export class LongJobTaskNotStartedError extends PlatformError {
  override readonly code = SchedulingErrorCode.TaskNotStarted;

  constructor(jobId: string, reason: string) {
    super(`The task of long job ${jobId} did not start: ${reason}`, {
      details: { jobId, reason },
    });
  }
}
