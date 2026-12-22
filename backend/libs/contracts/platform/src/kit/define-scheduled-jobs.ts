import { ScheduledJobLimits } from '../constants/scheduled-jobs.constants.ts';
import { Compensation } from '../enums/compensation.enum.ts';
import { EmptySchema } from '../schemas/empty.schema.ts';
import {
  LongJobCancellationSchema,
  LongJobListSchema,
  LongJobRefSchema,
  ScheduledJobListSchema,
  ScheduledJobManualRunSchema,
  ScheduledJobRefSchema,
  ScheduledJobRunsSchema,
} from '../schemas/scheduled-jobs.schema.ts';
import { defineRpc, type RpcDefinition } from './define-rpc.ts';

/** The scheduled and long job RPCs of a service, with the keys its contract uses. */
export interface ScheduledJobRpcs {
  readonly scheduledJobsList: RpcDefinition<
    typeof EmptySchema,
    typeof ScheduledJobListSchema
  >;
  readonly scheduledJobRuns: RpcDefinition<
    typeof ScheduledJobRefSchema,
    typeof ScheduledJobRunsSchema
  >;
  readonly scheduledJobRun: RpcDefinition<
    typeof ScheduledJobRefSchema,
    typeof ScheduledJobManualRunSchema
  >;
  readonly longJobsList: RpcDefinition<
    typeof EmptySchema,
    typeof LongJobListSchema
  >;
  readonly longJobCancel: RpcDefinition<
    typeof LongJobRefSchema,
    typeof LongJobCancellationSchema
  >;
}

/**
 * Declares the `<service>.jobs.{list,runs,run,long-list,long-cancel}.v1` calls that the `@platform/service` runtime
 * answers in every service from its `JobRunner`, its job run history and its `LongJobs`. The ids are built from the service name and the `<S>Rpc` enum of
 * each contract must repeat them.
 * @param service Service name.
 * @returns The RPCs.
 */
export function defineScheduledJobRpcs(service: string): ScheduledJobRpcs {
  const id = (call: string) => `${service}.jobs.${call}.v1`;
  return {
    scheduledJobsList: defineRpc({
      id: id('list'),
      input: EmptySchema,
      output: ScheduledJobListSchema,
      idempotent: true,
      mutating: false,
      timeoutMs: ScheduledJobLimits.readTimeoutMs,
      description: `Lists the scheduled jobs of ${service} with their schedule and latest run.`,
    }),
    scheduledJobRuns: defineRpc({
      id: id('runs'),
      input: ScheduledJobRefSchema,
      output: ScheduledJobRunsSchema,
      idempotent: true,
      mutating: false,
      timeoutMs: ScheduledJobLimits.readTimeoutMs,
      description: `Reads the latest runs of a scheduled job of ${service}, newest first.`,
    }),
    scheduledJobRun: defineRpc({
      id: id('run'),
      input: ScheduledJobRefSchema,
      output: ScheduledJobManualRunSchema,
      idempotent: true,
      compensatedBy: Compensation.None,
      compensationReason:
        'A job run does work its schedule would do anyway and every job tolerates running again: there is nothing to undo.',
      timeoutMs: ScheduledJobLimits.runTimeoutMs,
      description: `Starts a manual run of a scheduled job of ${service} without waiting for it; the history marks it manual.`,
    }),
    longJobsList: defineRpc({
      id: id('long-list'),
      input: EmptySchema,
      output: LongJobListSchema,
      idempotent: true,
      mutating: false,
      timeoutMs: ScheduledJobLimits.readTimeoutMs,
      description: `Lists the latest long jobs of ${service} with their state and progress, newest first.`,
    }),
    longJobCancel: defineRpc({
      id: id('long-cancel'),
      input: LongJobRefSchema,
      output: LongJobCancellationSchema,
      idempotent: true,
      compensatedBy: Compensation.None,
      compensationReason:
        'A cancelled job stops at its next checkpoint and an operator starts a new one if needed: nothing is undone.',
      timeoutMs: ScheduledJobLimits.cancelTimeoutMs,
      description: `Cancels a long job of ${service}: a queued one at once, a running one at its next heartbeat.`,
    }),
  };
}
