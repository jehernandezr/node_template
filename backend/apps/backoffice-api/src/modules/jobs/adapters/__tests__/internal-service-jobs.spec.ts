import { AgreementsScheduledJobRpcs } from '@contracts/agreements';
import {
  backofficeApiContract,
  BackofficeApiScheduledJobRpcs,
} from '@contracts/backoffice-api';
import { BillingScheduledJobRpcs } from '@contracts/billing';
import { FilesScheduledJobRpcs } from '@contracts/files';
import { IdentityScheduledJobRpcs } from '@contracts/identity';
import { NotificationsScheduledJobRpcs } from '@contracts/notifications';
import {
  PlatformErrorCode,
  ScheduledJobRunStart,
  ScheduledJobScheduleKind,
  type LongJobCancellation,
  type LongJobList,
  type LongJobRef,
  type ScheduledJobList,
  type ScheduledJobManualRun,
  type ScheduledJobRef,
  type ScheduledJobRpcs,
} from '@contracts/platform';
import { ReportsScheduledJobRpcs } from '@contracts/reports';
import { SagasScheduledJobRpcs } from '@contracts/sagas';
import { TasksScheduledJobRpcs } from '@contracts/tasks';
import { RpcHandler, type HandlerResult } from '@platform/internal-api';
import { InProcessInternalApi } from '@platform/internal-api/test-utils';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { RpcOutcome } from '@platform/primitives';
import { InternalServiceJobs } from '../internal-service-jobs.ts';

const ALL: readonly ScheduledJobRpcs[] = [
  IdentityScheduledJobRpcs,
  BillingScheduledJobRpcs,
  NotificationsScheduledJobRpcs,
  ReportsScheduledJobRpcs,
  TasksScheduledJobRpcs,
  SagasScheduledJobRpcs,
  FilesScheduledJobRpcs,
  BackofficeApiScheduledJobRpcs,
  AgreementsScheduledJobRpcs,
];

/** A service with one interval job and no runs. */
class OneJob extends RpcHandler<
  typeof FilesScheduledJobRpcs.scheduledJobsList
> {
  override async handle(): Promise<HandlerResult<ScheduledJobList>> {
    return {
      outcome: RpcOutcome.success({
        jobs: [
          {
            name: 'files.sweep',
            scheduleKind: ScheduledJobScheduleKind.Interval,
            everyMs: 60_000,
            cron: null,
            exclusive: true,
            lastRun: null,
          },
        ],
      }),
    };
  }
}

/** A service that starts every run it is asked for. */
class StartsRuns extends RpcHandler<
  typeof FilesScheduledJobRpcs.scheduledJobRun
> {
  readonly asked: string[] = [];

  override async handle(
    input: ScheduledJobRef,
  ): Promise<HandlerResult<ScheduledJobManualRun>> {
    this.asked.push(input.job);
    return {
      outcome: RpcOutcome.success({
        job: input.job,
        start: ScheduledJobRunStart.Started,
      }),
    };
  }
}

/** A service with no long jobs that cancels every job it is asked to. */
class CancelsLongJobs extends RpcHandler<
  typeof FilesScheduledJobRpcs.longJobCancel
> {
  readonly asked: string[] = [];

  override async handle(
    input: LongJobRef,
  ): Promise<HandlerResult<LongJobCancellation>> {
    this.asked.push(input.jobId);
    return {
      outcome: RpcOutcome.success({ jobId: input.jobId, cancelled: true }),
    };
  }
}

/** A service without long jobs. */
class NoLongJobs extends RpcHandler<typeof FilesScheduledJobRpcs.longJobsList> {
  override async handle(): Promise<HandlerResult<LongJobList>> {
    return { outcome: RpcOutcome.success({ jobs: [] }) };
  }
}

const setup = () => {
  const ids = new SequentialIdGenerator();
  const api = new InProcessInternalApi({
    clock: new FixedClock(),
    ids,
    calls: ALL.flatMap((rpcs) => Object.values(rpcs)),
  });
  return { api, jobs: new InternalServiceJobs(api.client, ids) };
};

describe('InternalServiceJobs', () => {
  it('lists every service and marks the ones that do not answer', async () => {
    const { api, jobs } = setup();
    api.router.register(FilesScheduledJobRpcs.scheduledJobsList, new OneJob());

    const services = await jobs.jobs();

    expect(services).toHaveLength(ALL.length);
    expect(services).toContainEqual(
      expect.objectContaining({ service: 'files', available: true }),
    );
    expect(
      services.find((entry) => entry.service === 'files')?.jobs[0]?.name,
    ).toBe('files.sweep');
    expect(
      services.find((entry) => entry.service === backofficeApiContract.service),
    ).toEqual({
      service: backofficeApiContract.service,
      available: false,
      jobs: [],
    });
  });

  it('asks the service that runs the job to start it', async () => {
    const { api, jobs } = setup();
    const handler = new StartsRuns();
    api.router.register(FilesScheduledJobRpcs.scheduledJobRun, handler);

    const answer = await jobs.run('files', 'files.sweep');

    expect(answer.start).toBe(ScheduledJobRunStart.Started);
    expect(handler.asked).toEqual(['files.sweep']);
  });

  it('lists the long jobs of a service and asks it to cancel one', async () => {
    const { api, jobs } = setup();
    const cancels = new CancelsLongJobs();
    api.router.register(FilesScheduledJobRpcs.longJobsList, new NoLongJobs());
    api.router.register(FilesScheduledJobRpcs.longJobCancel, cancels);
    const jobId = new SequentialIdGenerator().next().toString();

    await expect(jobs.longJobs('files')).resolves.toEqual({ jobs: [] });
    await expect(jobs.cancelLongJob('files', jobId)).resolves.toEqual({
      jobId,
      cancelled: true,
    });
    expect(cancels.asked).toEqual([jobId]);
  });

  it('fails when a service does not answer for its long jobs', async () => {
    const { jobs } = setup();

    await expect(jobs.longJobs('files')).rejects.toThrow();
  });

  it('rejects a service the backoffice does not reach', async () => {
    const { jobs } = setup();

    await expect(jobs.runs('nope', 'job')).rejects.toMatchObject({
      code: PlatformErrorCode.ResourceNotFound,
    });
  });

  it('fails when the service does not answer', async () => {
    const { jobs } = setup();

    await expect(jobs.run('files', 'files.sweep')).rejects.toThrow();
  });
});
