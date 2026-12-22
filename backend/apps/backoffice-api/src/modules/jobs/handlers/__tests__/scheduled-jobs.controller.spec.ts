import {
  AuthMethodReference,
  PlatformRole,
  TokenAudience,
} from '@contracts/identity';
import type { ServiceScheduledJobs } from '@contracts/backoffice-api';
import {
  ScheduledJobRunStart,
  type LongJobCancellation,
  type LongJobList,
  type ScheduledJobManualRun,
  type ScheduledJobRuns,
} from '@contracts/platform';
import type { UserActor } from '@platform/auth';
import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { ActorType } from '@platform/observability';
import { RecordingLogger } from '@platform/observability/test-utils';
import { ScheduledJobsUseCase } from '../../application/scheduled-jobs.use-case.ts';
import { ServiceJobs } from '../../ports/service-jobs.ts';
import { ScheduledJobsController } from '../scheduled-jobs.controller.ts';

const ids = new SequentialIdGenerator();
const OPERATOR = ids.next().toString();

const ADMIN: UserActor = {
  kind: ActorType.User,
  userId: OPERATOR,
  tenantId: ids.next().toString(),
  homeTenantId: ids.next().toString(),
  sessionId: ids.next().toString(),
  audience: TokenAudience.Backoffice,
  authMethods: [AuthMethodReference.Passkey],
  authTime: 1_767_225_600,
  roles: [],
  platformRoles: [PlatformRole.SuperAdmin],
  permissionVersion: '1.1',
  region: 'eu',
  sessionExpiresAt: 1_767_229_200,
  tokenId: 'jti-1',
};

/** One service with no jobs; every run request starts and every cancellation succeeds. */
class StartingServiceJobs extends ServiceJobs {
  readonly started: [string, string][] = [];
  readonly cancelled: [string, string][] = [];

  override async jobs(): Promise<ServiceScheduledJobs[]> {
    return [{ service: 'files', available: true, jobs: [] }];
  }

  override async runs(
    _service: string,
    job: string,
  ): Promise<ScheduledJobRuns> {
    return { job, runs: [] };
  }

  override async run(
    service: string,
    job: string,
  ): Promise<ScheduledJobManualRun> {
    this.started.push([service, job]);
    return { job, start: ScheduledJobRunStart.Started };
  }

  override async longJobs(): Promise<LongJobList> {
    return { jobs: [] };
  }

  override async cancelLongJob(
    service: string,
    jobId: string,
  ): Promise<LongJobCancellation> {
    this.cancelled.push([service, jobId]);
    return { jobId, cancelled: true };
  }
}

describe('ScheduledJobsController', () => {
  const setup = () => {
    const services = new StartingServiceJobs();
    const logger = new RecordingLogger();
    const controller = new ScheduledJobsController(
      new ScheduledJobsUseCase(services, logger),
    );
    return { services, logger, controller };
  };

  it('lists the jobs of every service and the runs of one', async () => {
    const { controller } = setup();

    await expect(controller.listScheduledJobs()).resolves.toEqual({
      services: [{ service: 'files', available: true, jobs: [] }],
    });
    await expect(
      controller.listScheduledJobRuns({ service: 'files', job: 'sweep' }),
    ).resolves.toEqual({ job: 'sweep', runs: [] });
  });

  it('starts a manual run and logs the operator with the reason', async () => {
    const { services, logger, controller } = setup();

    const result = await controller.runScheduledJob(
      { service: 'files', job: 'sweep', reason: 'Backlog' },
      ADMIN,
    );

    expect(result.start).toBe(ScheduledJobRunStart.Started);
    expect(services.started).toEqual([['files', 'sweep']]);
    expect(logger.entries.at(-1)?.fields).toMatchObject({
      operatorId: OPERATOR,
      reason: 'Backlog',
      start: ScheduledJobRunStart.Started,
    });
  });

  it('lists the long jobs of a service', async () => {
    const { controller } = setup();

    await expect(
      controller.listLongJobs({ service: 'files' }),
    ).resolves.toEqual({ jobs: [] });
  });

  it('cancels a long job and logs the operator with the reason', async () => {
    const { services, logger, controller } = setup();
    const jobId = ids.next().toString();

    const result = await controller.cancelLongJob(
      { service: 'files', jobId, reason: 'Wrong month' },
      ADMIN,
    );

    expect(result).toEqual({ jobId, cancelled: true });
    expect(services.cancelled).toEqual([['files', jobId]]);
    expect(logger.entries.at(-1)?.fields).toMatchObject({
      jobId,
      operatorId: OPERATOR,
      reason: 'Wrong month',
      cancelled: true,
    });
  });
});
