import type { ServiceScheduledJobs } from '@contracts/backoffice-api';
import type {
  ScheduledJobManualRun,
  ScheduledJobRuns,
} from '@contracts/platform';

/** Reads and starts the scheduled jobs of the services the backoffice reaches, through their internal API. */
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
}
