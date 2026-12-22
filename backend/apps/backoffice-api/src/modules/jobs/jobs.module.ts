import { Module } from '@nestjs/common';
import { InternalServiceJobs } from './adapters/internal-service-jobs.ts';
import { ScheduledJobsUseCase } from './application/scheduled-jobs.use-case.ts';
import { ScheduledJobsController } from './handlers/scheduled-jobs.controller.ts';
import { ServiceJobs } from './ports/service-jobs.ts';

/** The scheduled jobs of every service, read and started through the internal API of each. */
@Module({
  controllers: [ScheduledJobsController],
  providers: [
    ScheduledJobsUseCase,
    { provide: ServiceJobs, useClass: InternalServiceJobs },
  ],
})
export class JobsModule {}
