import { ScheduledJobLimits } from '../constants/scheduled-jobs.constants.ts';
import { Compensation } from '../enums/compensation.enum.ts';
import { EmptySchema } from '../schemas/empty.schema.ts';
import {
  ScheduledJobListSchema,
  ScheduledJobManualRunSchema,
  ScheduledJobRefSchema,
  ScheduledJobRunsSchema,
} from '../schemas/scheduled-jobs.schema.ts';
import { defineRpc, type RpcDefinition } from './define-rpc.ts';

/** The scheduled job RPCs of a service, with the keys its contract uses. */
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
}

/**
 * Declares the `<service>.jobs.{list,runs,run}.v1` calls that the `@platform/service` runtime answers in every
 * service from its `JobRunner` and job run history. The ids are built from the service name and the `<S>Rpc` enum of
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
  };
}
