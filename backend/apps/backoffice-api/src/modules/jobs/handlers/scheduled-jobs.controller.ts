import {
  CancelLongJobRoute,
  ListLongJobsRoute,
  ListScheduledJobRunsRoute,
  ListScheduledJobsRoute,
  RunScheduledJobRoute,
  type CancelServiceLongJobRequest,
  type RunServiceJobRequest,
  type ScheduledJobsOverview,
  type ServiceJobRequest,
  type ServiceLongJobsRequest,
} from '@contracts/backoffice-api';
import type {
  LongJobCancellation,
  LongJobList,
  ScheduledJobManualRun,
  ScheduledJobRuns,
} from '@contracts/platform';
import { ActingUser, type Actor } from '@platform/auth';
import { CurrentActor, Endpoint, Input, Resource } from '@platform/http/nest';
import { BackofficeApiResource } from '../../../shared/enums/backoffice-api-resource.enum.ts';
import { ScheduledJobsUseCase } from '../application/scheduled-jobs.use-case.ts';

/**
 * HTTP routes of the jobs of every service: the scheduled jobs, the runs of one and a manual run, and the long jobs
 * of a service and their cancellation.
 */
@Resource(BackofficeApiResource.Jobs)
export class ScheduledJobsController {
  constructor(private readonly jobs: ScheduledJobsUseCase) {}

  /**
   * Lists the jobs of every service.
   * @returns One entry per service.
   */
  @Endpoint(ListScheduledJobsRoute)
  listScheduledJobs(): Promise<ScheduledJobsOverview> {
    return this.jobs.overview();
  }

  /**
   * Reads the latest runs of a job.
   * @param input Service and job.
   * @returns The runs, newest first.
   */
  @Endpoint(ListScheduledJobRunsRoute)
  listScheduledJobRuns(
    @Input() input: ServiceJobRequest,
  ): Promise<ScheduledJobRuns> {
    return this.jobs.runs(input.service, input.job);
  }

  /**
   * Starts a manual run of a job on behalf of the operator.
   * @param input Service, job and reason.
   * @param actor Operator, authenticated with a backoffice token.
   * @returns Whether it started.
   */
  @Endpoint(RunScheduledJobRoute)
  runScheduledJob(
    @Input() input: RunServiceJobRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<ScheduledJobManualRun> {
    return this.jobs.run({
      service: input.service,
      job: input.job,
      operatorId: ActingUser.of(actor).userId,
      reason: input.reason,
    });
  }

  /**
   * Lists the latest long jobs of a service.
   * @param input Service.
   * @returns The jobs, newest first.
   */
  @Endpoint(ListLongJobsRoute)
  listLongJobs(@Input() input: ServiceLongJobsRequest): Promise<LongJobList> {
    return this.jobs.longJobs(input.service);
  }

  /**
   * Cancels a long job on behalf of the operator.
   * @param input Service, job and reason.
   * @param actor Operator, authenticated with a backoffice token.
   * @returns Whether it was cancelled.
   */
  @Endpoint(CancelLongJobRoute)
  cancelLongJob(
    @Input() input: CancelServiceLongJobRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<LongJobCancellation> {
    return this.jobs.cancelLongJob({
      service: input.service,
      jobId: input.jobId,
      operatorId: ActingUser.of(actor).userId,
      reason: input.reason,
    });
  }
}
