import { z } from 'zod';
import { ScheduledJobLimits } from '../constants/scheduled-jobs.constants.ts';
import {
  LongJobState,
  ScheduledJobRunResult,
  ScheduledJobRunStart,
  ScheduledJobScheduleKind,
  ScheduledJobTrigger,
} from '../enums/scheduled-job.enum.ts';
import type {
  LongJob,
  LongJobCancellation,
  LongJobList,
  LongJobRef,
  ScheduledJob,
  ScheduledJobList,
  ScheduledJobManualRun,
  ScheduledJobRef,
  ScheduledJobRun,
  ScheduledJobRuns,
} from '../types/scheduled-jobs.type.ts';
import { TimestampSchema } from './timestamp.schema.ts';

const FieldSchema = z.string().min(1).max(ScheduledJobLimits.fieldMaxLength);

export const ScheduledJobRunSchema = z
  .strictObject({
    runId: FieldSchema,
    job: FieldSchema,
    trigger: z.enum(ScheduledJobTrigger),
    result: z.enum(ScheduledJobRunResult),
    startedAt: TimestampSchema,
    finishedAt: TimestampSchema,
    failedItems: z.number().int().nonnegative(),
    error: z.string().max(ScheduledJobLimits.errorMaxLength).nullable(),
  })
  .describe(
    'A finished run of a scheduled job: trigger, result, times, failed items and error.',
  ) satisfies z.ZodType<ScheduledJobRun>;

export const ScheduledJobSchema = z
  .strictObject({
    name: FieldSchema,
    scheduleKind: z.enum(ScheduledJobScheduleKind),
    everyMs: z.number().int().positive().nullable(),
    cron: FieldSchema.nullable(),
    exclusive: z.boolean(),
    lastRun: ScheduledJobRunSchema.nullable(),
  })
  .describe(
    'A scheduled job of a service with its schedule and latest run.',
  ) satisfies z.ZodType<ScheduledJob>;

export const ScheduledJobListSchema = z
  .strictObject({
    jobs: z.array(ScheduledJobSchema).max(ScheduledJobLimits.maxJobs),
  })
  .describe(
    'The scheduled jobs of a service, by name.',
  ) satisfies z.ZodType<ScheduledJobList>;

export const ScheduledJobRefSchema = z
  .strictObject({ job: FieldSchema })
  .describe(
    'A scheduled job of a service, by name.',
  ) satisfies z.ZodType<ScheduledJobRef>;

export const ScheduledJobRunsSchema = z
  .strictObject({
    job: FieldSchema,
    runs: z.array(ScheduledJobRunSchema).max(ScheduledJobLimits.maxRuns),
  })
  .describe(
    'The latest runs of a scheduled job, newest first.',
  ) satisfies z.ZodType<ScheduledJobRuns>;

export const ScheduledJobManualRunSchema = z
  .strictObject({ job: FieldSchema, start: z.enum(ScheduledJobRunStart) })
  .describe(
    'Whether a manual run of a scheduled job started.',
  ) satisfies z.ZodType<ScheduledJobManualRun>;

const CountSchema = z.number().int().nonnegative();

export const LongJobSchema = z
  .strictObject({
    jobId: FieldSchema,
    kind: FieldSchema,
    key: FieldSchema.nullable(),
    state: z.enum(LongJobState),
    done: CountSchema,
    total: CountSchema.nullable(),
    attempts: CountSchema,
    cancelRequested: z.boolean(),
    lastError: z.string().max(ScheduledJobLimits.errorMaxLength).nullable(),
    createdAt: TimestampSchema,
    heartbeatAt: TimestampSchema.nullable(),
    finishedAt: TimestampSchema.nullable(),
  })
  .describe(
    'A long job of a service: kind, state, progress, attempts and times, without its payload or checkpoint.',
  ) satisfies z.ZodType<LongJob>;

export const LongJobListSchema = z
  .strictObject({
    jobs: z.array(LongJobSchema).max(ScheduledJobLimits.maxLongJobs),
  })
  .describe(
    'The latest long jobs of a service, newest first.',
  ) satisfies z.ZodType<LongJobList>;

export const LongJobRefSchema = z
  .strictObject({ jobId: FieldSchema })
  .describe('A long job of a service, by id.') satisfies z.ZodType<LongJobRef>;

export const LongJobCancellationSchema = z
  .strictObject({ jobId: FieldSchema, cancelled: z.boolean() })
  .describe(
    'Whether a long job was cancelled: false when it does not exist or already finished.',
  ) satisfies z.ZodType<LongJobCancellation>;
