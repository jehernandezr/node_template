import type { ScheduledJob } from '@contracts/platform';

/** The scheduled jobs of one service, or none when it did not answer. */
export interface ServiceScheduledJobs {
  service: string;
  available: boolean;
  jobs: ScheduledJob[];
}

/** The scheduled jobs of every service the backoffice reaches. */
export interface ScheduledJobsOverview {
  services: ServiceScheduledJobs[];
}

/** A scheduled job of a service. */
export interface ServiceJobRequest {
  service: string;
  job: string;
}

/** A manual run an operator asks for, with its reason. */
export interface RunServiceJobRequest {
  service: string;
  job: string;
  reason: string;
}
