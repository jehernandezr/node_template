import { z } from 'zod';
import { IdentityLimits } from '@contracts/identity';
import { ScheduledJobLimits, ScheduledJobSchema } from '@contracts/platform';
import { BackofficeApiLimits } from '../constants/backoffice-api.constants.ts';
import type {
  CancelServiceLongJobRequest,
  RunServiceJobRequest,
  ScheduledJobsOverview,
  ServiceJobRequest,
  ServiceLongJobsRequest,
  ServiceScheduledJobs,
} from '../types/scheduled-jobs.type.ts';
import { ServiceNameSchema } from './company-console.schema.ts';

const JobNameSchema = z.string().min(1).max(ScheduledJobLimits.fieldMaxLength);
const ReasonSchema = z
  .string()
  .trim()
  .min(1)
  .max(IdentityLimits.reasonMaxLength);

export const ServiceScheduledJobsSchema = z
  .strictObject({
    service: ServiceNameSchema,
    available: z.boolean(),
    jobs: z.array(ScheduledJobSchema).max(ScheduledJobLimits.maxJobs),
  })
  .describe(
    'The scheduled jobs of one service, empty and unavailable when it did not answer.',
  ) satisfies z.ZodType<ServiceScheduledJobs>;

export const ScheduledJobsOverviewSchema = z
  .strictObject({
    services: z
      .array(ServiceScheduledJobsSchema)
      .max(BackofficeApiLimits.maxServices),
  })
  .describe(
    'The scheduled jobs of every service the backoffice reaches.',
  ) satisfies z.ZodType<ScheduledJobsOverview>;

export const ServiceJobRequestSchema = z
  .strictObject({ service: ServiceNameSchema, job: JobNameSchema })
  .describe(
    'A scheduled job of a service.',
  ) satisfies z.ZodType<ServiceJobRequest>;

export const RunServiceJobRequestSchema = z
  .strictObject({
    service: ServiceNameSchema,
    job: JobNameSchema,
    reason: ReasonSchema,
  })
  .describe(
    'A manual run of a scheduled job and why the operator asks for it.',
  ) satisfies z.ZodType<RunServiceJobRequest>;

export const ServiceLongJobsRequestSchema = z
  .strictObject({ service: ServiceNameSchema })
  .describe(
    'The long jobs of a service.',
  ) satisfies z.ZodType<ServiceLongJobsRequest>;

export const CancelServiceLongJobRequestSchema = z
  .strictObject({
    service: ServiceNameSchema,
    jobId: JobNameSchema,
    reason: ReasonSchema,
  })
  .describe(
    'A cancellation of a long job of a service and why the operator asks for it.',
  ) satisfies z.ZodType<CancelServiceLongJobRequest>;
