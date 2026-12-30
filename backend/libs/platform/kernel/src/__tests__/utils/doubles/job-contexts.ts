import type { JobContext } from '../../../ports/scheduling/scheduled-job.ts';
import { FixedClock } from './fixed-clock.ts';

/** Run contexts to call `ScheduledJob.run()` directly in a test. */
export class JobContexts {
  private static readonly STARTED_AT = new FixedClock().now();

  /** A run in progress, which nobody aborts. */
  static live(runId = 'test-run'): JobContext {
    return {
      signal: new AbortController().signal,
      startedAt: JobContexts.STARTED_AT,
      runId,
    };
  }

  /** A run whose deadline already expired: the job must stop at the next safe point. */
  static aborted(runId = 'test-run'): JobContext {
    return {
      signal: AbortSignal.abort(),
      startedAt: JobContexts.STARTED_AT,
      runId,
    };
  }
}
