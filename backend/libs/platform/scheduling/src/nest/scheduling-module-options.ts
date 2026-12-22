import type { Abstract, Type } from '@nestjs/common';
import type { JobLock } from '@platform/kernel';
import type { LoggerPort, MetricsPort } from '@platform/observability';
import type { JobRunLog } from '../job-run-log.ts';
import type { LongJobs } from '../long-jobs.ts';
import type { OneOffJobs } from '../one-off-jobs.ts';
import type { SchedulingMode } from '../scheduling-mode.enum.ts';

/**
 * `SchedulingModule` options that can come from configuration, so
 * `forRootAsync` builds them with a factory.
 */
export interface SchedulingModuleOptions {
  /** `SchedulingMode.InProcess` by default. */
  readonly mode?: SchedulingMode;
  /** Time that `stop` waits for running jobs on shutdown. 10 000 ms by default. */
  readonly shutdownGraceMs?: number;
  /** Most long jobs one process runs at once. 1 by default. */
  readonly longJobConcurrency?: number;
}

/**
 * Adapters of `SchedulingModule`. They are passed as a type or token, not as an
 * instance, and are fixed when composing the module: they are the same in `forRoot` and in `forRootAsync`.
 */
export interface SchedulingModuleExtras {
  /** `LoggerPort` implementation provided by the service observability. */
  readonly logger: Type<LoggerPort> | Abstract<LoggerPort>;
  /** `InProcessJobLock` by default; with several processes, `ValkeyJobLock`. */
  readonly lock?: Type<JobLock> | Abstract<JobLock>;
  /** `MetricsPort` implementation provided by the service observability. */
  readonly metrics: Type<MetricsPort> | Abstract<MetricsPort>;
  /** History of the runs; in memory when absent. */
  readonly runLog?: Type<JobRunLog> | Abstract<JobRunLog>;
  /** Store of the one-off jobs; in memory when absent. */
  readonly oneOffJobs?: Type<OneOffJobs> | Abstract<OneOffJobs>;
  /** Store of the long jobs; in memory when absent. */
  readonly longJobs?: Type<LongJobs> | Abstract<LongJobs>;
}
