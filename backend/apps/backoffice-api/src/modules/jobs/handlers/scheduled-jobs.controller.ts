import {
  ListScheduledJobRunsRoute,
  ListScheduledJobsRoute,
  RunScheduledJobRoute,
  type RunServiceJobRequest,
  type ScheduledJobsOverview,
  type ServiceJobRequest,
} from '@contracts/backoffice-api';
import type {
  ScheduledJobManualRun,
  ScheduledJobRuns,
} from '@contracts/platform';
import { ActingUser, type Actor } from '@platform/auth';
import { CurrentActor, Endpoint, Input, Resource } from '@platform/http/nest';
import { BackofficeApiResource } from '../../../shared/enums/backoffice-api-resource.enum.ts';
import { ScheduledJobsUseCase } from '../application/scheduled-jobs.use-case.ts';

/** HTTP routes of the scheduled jobs of every service: the list, the runs of a job and a manual run. */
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
}
