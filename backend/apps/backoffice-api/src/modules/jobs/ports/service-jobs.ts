import type { ServiceScheduledJobs } from '@contracts/backoffice-api';
import type {
  LongJobCancellation,
  LongJobList,
  ScheduledJobManualRun,
  ScheduledJobRuns,
} from '@contracts/platform';

/** Reads and starts the scheduled jobs, and lists and cancels the long jobs, of the services the backoffice reaches, through their internal API. */
export abstract class ServiceJobs {
  /**
   * The jobs of every service.
   * @returns One entry per service, empty and unavailable when it did not answer.
   */
  abstract jobs(): Promise<ServiceScheduledJobs[]>;

  /**
   * The latest runs of a job.
   * @param service Service that runs it.
   * @param job Job name.
   * @returns The runs, newest first.
   * @throws UnknownServiceError if the backoffice does not reach the service.
   * @throws PeerUnavailableError if the service does not answer.
   */
  abstract runs(service: string, job: string): Promise<ScheduledJobRuns>;

  /**
   * Starts a manual run of a job.
   * @param service Service that runs it.
   * @param job Job name.
   * @returns Whether it started.
   * @throws UnknownServiceError if the backoffice does not reach the service.
   * @throws PeerUnavailableError if the service does not answer.
   */
  abstract run(service: string, job: string): Promise<ScheduledJobManualRun>;

  /**
   * The latest long jobs of a service.
   * @param service Service that runs them.
   * @returns The jobs, newest first.
   * @throws UnknownServiceError if the backoffice does not reach the service.
   * @throws PeerUnavailableError if the service does not answer.
   */
  abstract longJobs(service: string): Promise<LongJobList>;

  /**
   * Asks the service to stop a long job: a queued one ends at once, a running one at its next heartbeat.
   * @param service Service that runs it.
   * @param jobId Id of the job.
   * @returns Whether it was cancelled.
   * @throws UnknownServiceError if the backoffice does not reach the service.
   * @throws PeerUnavailableError if the service does not answer.
   */
  abstract cancelLongJob(
    service: string,
    jobId: string,
  ): Promise<LongJobCancellation>;
}
