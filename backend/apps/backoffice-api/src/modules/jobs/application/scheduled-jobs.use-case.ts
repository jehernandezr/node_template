import { Injectable } from '@nestjs/common';
import type { ScheduledJobsOverview } from '@contracts/backoffice-api';
import type {
  LongJobCancellation,
  LongJobList,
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

/** A cancellation of a long job an operator asks for. */
export interface LongJobCancelRequest {
  readonly service: string;
  readonly jobId: string;
  readonly operatorId: string;
  readonly reason: string;
}

/** Lists the scheduled jobs of every service, reads their runs and starts a manual run, and lists and cancels long jobs, on behalf of an operator. */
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

  /**
   * The latest long jobs of a service.
   * @param service Service that runs them.
   * @returns The jobs, newest first.
   * @throws UnknownServiceError if the backoffice does not reach the service.
   * @throws PeerUnavailableError if the service does not answer.
   */
  longJobs(service: string): Promise<LongJobList> {
    return this.services.longJobs(service);
  }

  /**
   * Cancels a long job and logs the operator and the reason.
   * @param request Service, job, operator and reason.
   * @returns Whether it was cancelled.
   * @throws UnknownServiceError if the backoffice does not reach the service.
   * @throws PeerUnavailableError if the service does not answer.
   */
  async cancelLongJob(
    request: LongJobCancelRequest,
  ): Promise<LongJobCancellation> {
    const result = await this.services.cancelLongJob(
      request.service,
      request.jobId,
    );
    this.logger.info('An operator asked to cancel a long job', {
      service: request.service,
      jobId: request.jobId,
      operatorId: request.operatorId,
      reason: request.reason,
      cancelled: result.cancelled,
    });
    return result;
  }
}
