import { Injectable } from '@nestjs/common';
import type { ScheduledJobsOverview } from '@contracts/backoffice-api';
import type {
  ScheduledJobManualRun,
  ScheduledJobRuns,
} from '@contracts/platform';
import { LoggerPort } from '@platform/observability';
import { ServiceJobs } from '../ports/service-jobs.ts';

/** A manual run an operator asks for. */
export interface ManualJobRun {
  readonly service: string;
  readonly job: string;
  readonly operatorId: string;
  readonly reason: string;
}

/** Lists the scheduled jobs of every service, reads their runs and starts a manual run on behalf of an operator. */
@Injectable()
export class ScheduledJobsUseCase {
  constructor(
    private readonly services: ServiceJobs,
    private readonly logger: LoggerPort,
  ) {}

  /**
   * The jobs of every service with their latest run.
   * @returns One entry per service, marked unavailable when it did not answer.
   */
  async overview(): Promise<ScheduledJobsOverview> {
    return { services: await this.services.jobs() };
  }

  /**
   * The latest runs of a job.
   * @param service Service that runs it.
   * @param job Job name.
   * @returns The runs, newest first.
   * @throws UnknownServiceError if the backoffice does not reach the service.
   * @throws PeerUnavailableError if the service does not answer.
   */
  runs(service: string, job: string): Promise<ScheduledJobRuns> {
    return this.services.runs(service, job);
  }

  /**
   * Starts a manual run and logs the operator and the reason.
   * @param request Service, job, operator and reason.
   * @returns Whether it started.
   * @throws UnknownServiceError if the backoffice does not reach the service.
   * @throws PeerUnavailableError if the service does not answer.
   */
  async run(request: ManualJobRun): Promise<ScheduledJobManualRun> {
    const result = await this.services.run(request.service, request.job);
    this.logger.info('An operator asked for a manual job run', {
      service: request.service,
      job: request.job,
      operatorId: request.operatorId,
      reason: request.reason,
      start: result.start,
    });
    return result;
  }
}
