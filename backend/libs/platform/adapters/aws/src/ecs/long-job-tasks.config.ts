import { ConfigSection } from '@platform/config';
import { z } from 'zod';

const IdsSchema = z.string().transform((raw) =>
  raw
    .split(',')
    .map((id) => id.trim())
    .filter((id) => id !== ''),
);

/**
 * Where the long jobs placed in a task run: the service's long-job task definition, its cluster, and the comma-separated
 * private subnets and security groups of the task. All four or none: without them a job placed in a task runs in the
 * worker, as in `local`.
 */
export const longJobTasksConfigSchema = z
  .object({
    LONG_JOBS_TASK_DEFINITION: z.string().trim().min(1).optional(),
    LONG_JOBS_CLUSTER: z.string().trim().min(1).optional(),
    LONG_JOBS_SUBNETS: IdsSchema.optional(),
    LONG_JOBS_SECURITY_GROUPS: IdsSchema.optional(),
  })
  .superRefine((settings, ctx) => {
    const given = [
      settings.LONG_JOBS_TASK_DEFINITION,
      settings.LONG_JOBS_CLUSTER,
      settings.LONG_JOBS_SUBNETS,
      settings.LONG_JOBS_SECURITY_GROUPS,
    ].filter((value) => value !== undefined && value.length > 0).length;
    if (given !== 0 && given !== 4) {
      ctx.addIssue({
        code: 'custom',
        message:
          'LONG_JOBS_TASK_DEFINITION, LONG_JOBS_CLUSTER, LONG_JOBS_SUBNETS and LONG_JOBS_SECURITY_GROUPS go together',
      });
    }
  });

/** Validated variables of the long-job tasks. */
export type LongJobTasksSettings = z.infer<typeof longJobTasksConfigSchema>;

/** Configuration section that `AwsModule` validates at startup. */
export const LongJobTasksConfig = new ConfigSection<LongJobTasksSettings>(
  'long-job-tasks',
  longJobTasksConfigSchema,
);
