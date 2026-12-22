import {
  Access,
  defineRoute,
  HttpMethod,
  PlatformErrorCode,
  ScheduledJobManualRunSchema,
  ScheduledJobRunsSchema,
  EmptySchema,
  LongJobCancellationSchema,
  LongJobListSchema,
} from '@contracts/platform';
import { PlatformRole, SessionGuardErrors } from '@contracts/identity';
import { BackofficeApiRoute } from '../enums/identifiers.enum.ts';
import {
  CancelServiceLongJobRequestSchema,
  RunServiceJobRequestSchema,
  ScheduledJobsOverviewSchema,
  ServiceJobRequestSchema,
  ServiceLongJobsRequestSchema,
} from '../schemas/scheduled-jobs.schema.ts';

/**
 * `GET /v1/jobs`: the scheduled jobs of every service with their schedule and latest run, read from the internal API
 * of each. A service that does not answer is marked unavailable instead of failing the page.
 */
export const ListScheduledJobsRoute = defineRoute({
  id: BackofficeApiRoute.ListScheduledJobs,
  method: HttpMethod.Get,
  path: '/v1/jobs',
  request: EmptySchema,
  response: ScheduledJobsOverviewSchema,
  errors: [...SessionGuardErrors, PlatformErrorCode.AuthForbidden],
  access: Access.authenticated({ platformRoles: Object.values(PlatformRole) }),
  description:
    'Lists the scheduled jobs of every service with their latest run.',
});

/** `GET /v1/jobs/{service}/{job}/runs`: the latest runs of a scheduled job, newest first. */
export const ListScheduledJobRunsRoute = defineRoute({
  id: BackofficeApiRoute.ListScheduledJobRuns,
  method: HttpMethod.Get,
  path: '/v1/jobs/{service}/{job}/runs',
  request: ServiceJobRequestSchema,
  response: ScheduledJobRunsSchema,
  errors: [
    ...SessionGuardErrors,
    PlatformErrorCode.AuthForbidden,
    PlatformErrorCode.ResourceNotFound,
    PlatformErrorCode.DependencyUnavailable,
  ],
  access: Access.authenticated({ platformRoles: Object.values(PlatformRole) }),
  description: 'Reads the latest runs of a scheduled job of a service.',
});

/**
 * `POST /v1/jobs/{service}/{job}/run`: starts a manual run of a scheduled job without waiting for it. The service
 * answers whether it started, whether a run was already in progress or whether it has no such job; the operator and
 * the reason go to the log. Only a super admin runs a job.
 */
export const RunScheduledJobRoute = defineRoute({
  id: BackofficeApiRoute.RunScheduledJob,
  method: HttpMethod.Post,
  path: '/v1/jobs/{service}/{job}/run',
  request: RunServiceJobRequestSchema,
  response: ScheduledJobManualRunSchema,
  errors: [
    ...SessionGuardErrors,
    PlatformErrorCode.AuthForbidden,
    PlatformErrorCode.ResourceNotFound,
    PlatformErrorCode.DependencyUnavailable,
  ],
  access: Access.authenticated({ platformRoles: [PlatformRole.SuperAdmin] }),
  description: 'Starts a manual run of a scheduled job of a service.',
});

/** `GET /v1/jobs/{service}/long`: the latest long jobs of a service with their state and progress, newest first. */
export const ListLongJobsRoute = defineRoute({
  id: BackofficeApiRoute.ListLongJobs,
  method: HttpMethod.Get,
  path: '/v1/jobs/{service}/long',
  request: ServiceLongJobsRequestSchema,
  response: LongJobListSchema,
  errors: [
    ...SessionGuardErrors,
    PlatformErrorCode.AuthForbidden,
    PlatformErrorCode.ResourceNotFound,
    PlatformErrorCode.DependencyUnavailable,
  ],
  access: Access.authenticated({ platformRoles: Object.values(PlatformRole) }),
  description: 'Lists the latest long jobs of a service.',
});

/**
 * `POST /v1/jobs/{service}/long/{jobId}/cancel`: cancels a long job, a queued one at once and a running one at its next
 * heartbeat. The answer is `false` when the job does not exist or already finished; the operator and the reason go to
 * the log. Only a super admin cancels a job.
 */
export const CancelLongJobRoute = defineRoute({
  id: BackofficeApiRoute.CancelLongJob,
  method: HttpMethod.Post,
  path: '/v1/jobs/{service}/long/{jobId}/cancel',
  request: CancelServiceLongJobRequestSchema,
  response: LongJobCancellationSchema,
  errors: [
    ...SessionGuardErrors,
    PlatformErrorCode.AuthForbidden,
    PlatformErrorCode.ResourceNotFound,
    PlatformErrorCode.DependencyUnavailable,
  ],
  access: Access.authenticated({ platformRoles: [PlatformRole.SuperAdmin] }),
  description: 'Cancels a long job of a service.',
});
