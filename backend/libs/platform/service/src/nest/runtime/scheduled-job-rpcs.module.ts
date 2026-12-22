import { Module, type DynamicModule } from '@nestjs/common';
import {
  LongJobState,
  ScheduledJobLimits,
  ScheduledJobRunResult,
  ScheduledJobRunStart,
  ScheduledJobTrigger,
  ScheduledJobScheduleKind,
  defineScheduledJobRpcs,
  type LongJob,
  type LongJobCancellation,
  type LongJobList,
  type LongJobRef,
  type RpcDefinition,
  type ScheduledJob,
  type ScheduledJobList,
  type ScheduledJobManualRun,
  type ScheduledJobRef,
  type ScheduledJobRun,
  type ScheduledJobRuns,
  type ServiceContract,
} from '@contracts/platform';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import {
  Clock,
  JobScheduleKind,
  type ScheduledJob as RegisteredJob,
} from '@platform/kernel';
import { RpcOutcome } from '@platform/primitives';
import {
  JobRunLog,
  JobRunner,
  JobRunResult,
  JobTrigger,
  LongJobStatus,
  LongJobs,
  type JobRunRecord,
  type LongJobRecord,
} from '@platform/scheduling';

/**
 * Answers the `<service>.jobs.{list,runs,run,long-list,long-cancel}.v1` calls of a service from its `JobRunner`,
 * `JobRunLog` and `LongJobs`, when its contract declares them with `defineScheduledJobRpcs`. A contract without them registers nothing.
 */
@Module({})
export class ScheduledJobRpcsModule {
  private static readonly STATES: Readonly<
    Record<LongJobStatus, LongJobState>
  > = {
    [LongJobStatus.Queued]: LongJobState.Queued,
    [LongJobStatus.Running]: LongJobState.Running,
    [LongJobStatus.Succeeded]: LongJobState.Succeeded,
    [LongJobStatus.Failed]: LongJobState.Failed,
    [LongJobStatus.Cancelled]: LongJobState.Cancelled,
  };

  /**
   * Registers the job RPCs the contract declares.
   * @param contract Contract of the service.
   * @returns The module.
   */
  static forContract(contract: ServiceContract): DynamicModule {
    const declared = new Set(
      Object.values(contract.rpcs).map((rpc: RpcDefinition) => rpc.id),
    );
    const rpcs = defineScheduledJobRpcs(contract.service);
    if (!Object.values(rpcs).every((rpc) => declared.has(rpc.id))) {
      return { module: ScheduledJobRpcsModule };
    }

    class ServiceScheduledJobRpcs {
      constructor(
        private readonly runner: JobRunner,
        private readonly runLog: JobRunLog,
        private readonly longJobs: LongJobs,
        private readonly clock: Clock,
      ) {}

      async list(): Promise<HandlerResult<ScheduledJobList>> {
        const jobs = await Promise.all(
          this.runner
            .jobs()
            .slice(0, ScheduledJobLimits.maxJobs)
            .map(async (job) => {
              const [lastRun] = await this.runLog.recent(job.name, 1);
              return ScheduledJobRpcsModule.jobView(job, lastRun ?? null);
            }),
        );
        return { outcome: RpcOutcome.success({ jobs }) };
      }

      async runs(
        input: ScheduledJobRef,
      ): Promise<HandlerResult<ScheduledJobRuns>> {
        const runs = await this.runLog.recent(
          input.job,
          ScheduledJobLimits.maxRuns,
        );
        return {
          outcome: RpcOutcome.success({
            job: input.job,
            runs: runs.map((run) => ScheduledJobRpcsModule.runView(run)),
          }),
        };
      }

      async run(
        input: ScheduledJobRef,
      ): Promise<HandlerResult<ScheduledJobManualRun>> {
        return {
          outcome: RpcOutcome.success({
            job: input.job,
            start: this.start(input.job),
          }),
        };
      }

      async longList(): Promise<HandlerResult<LongJobList>> {
        const jobs = await this.longJobs.recent(ScheduledJobLimits.maxLongJobs);
        return {
          outcome: RpcOutcome.success({
            jobs: jobs.map((job) => ScheduledJobRpcsModule.longJobView(job)),
          }),
        };
      }

      async longCancel(
        input: LongJobRef,
      ): Promise<HandlerResult<LongJobCancellation>> {
        const cancelled = await this.longJobs.cancel(
          input.jobId,
          this.clock.now(),
        );
        return {
          outcome: RpcOutcome.success({ jobId: input.jobId, cancelled }),
        };
      }

      private start(job: string): ScheduledJobRunStart {
        if (!this.runner.jobs().some((registered) => registered.name === job)) {
          return ScheduledJobRunStart.UnknownJob;
        }
        return this.runner.runManually(job)
          ? ScheduledJobRunStart.Started
          : ScheduledJobRunStart.AlreadyRunning;
      }
    }

    const prototype = ServiceScheduledJobRpcs.prototype;
    for (const [method, rpc] of [
      ['list', rpcs.scheduledJobsList],
      ['runs', rpcs.scheduledJobRuns],
      ['run', rpcs.scheduledJobRun],
      ['longList', rpcs.longJobsList],
      ['longCancel', rpcs.longJobCancel],
    ] as const) {
      const descriptor = Object.getOwnPropertyDescriptor(prototype, method);
      if (descriptor !== undefined) {
        InternalHandler(rpc)(prototype, method, descriptor);
      }
    }
    return {
      module: ScheduledJobRpcsModule,
      providers: [
        {
          provide: ServiceScheduledJobRpcs,
          useFactory: (
            runner: JobRunner,
            runLog: JobRunLog,
            longJobs: LongJobs,
            clock: Clock,
          ) => new ServiceScheduledJobRpcs(runner, runLog, longJobs, clock),
          inject: [JobRunner, JobRunLog, LongJobs, Clock],
        },
      ],
    };
  }

  private static jobView(
    job: RegisteredJob,
    lastRun: JobRunRecord | null,
  ): ScheduledJob {
    const schedule = job.schedule;
    const timing =
      schedule.kind === JobScheduleKind.Interval
        ? {
            scheduleKind: ScheduledJobScheduleKind.Interval,
            everyMs: schedule.everyMs,
            cron: null,
          }
        : {
            scheduleKind: ScheduledJobScheduleKind.Cron,
            everyMs: null,
            cron: schedule.expression,
          };
    return {
      name: job.name,
      ...timing,
      exclusive: job.exclusive,
      lastRun:
        lastRun === null ? null : ScheduledJobRpcsModule.runView(lastRun),
    };
  }

  private static longJobView(job: LongJobRecord): LongJob {
    return {
      jobId: job.jobId,
      kind: job.kind,
      key: job.key,
      state: ScheduledJobRpcsModule.STATES[job.status],
      done: job.progress.done,
      total: job.progress.total,
      attempts: job.attempts,
      cancelRequested: job.cancelRequested,
      lastError:
        job.lastError === null
          ? null
          : job.lastError.slice(0, ScheduledJobLimits.errorMaxLength),
      createdAt: job.createdAt.toISOString(),
      heartbeatAt: job.heartbeatAt?.toISOString() ?? null,
      finishedAt: job.finishedAt?.toISOString() ?? null,
    };
  }

  private static runView(run: JobRunRecord): ScheduledJobRun {
    return {
      runId: run.runId,
      job: run.job,
      trigger:
        run.trigger === JobTrigger.Manual
          ? ScheduledJobTrigger.Manual
          : ScheduledJobTrigger.Schedule,
      result:
        run.result === JobRunResult.Failed
          ? ScheduledJobRunResult.Failed
          : ScheduledJobRunResult.Succeeded,
      startedAt: run.startedAt.toISOString(),
      finishedAt: run.finishedAt.toISOString(),
      failedItems: run.failedItems,
      error:
        run.error === null
          ? null
          : run.error.slice(0, ScheduledJobLimits.errorMaxLength),
    };
  }
}
