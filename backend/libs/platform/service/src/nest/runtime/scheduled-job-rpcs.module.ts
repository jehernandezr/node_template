import { Module, type DynamicModule } from '@nestjs/common';
import {
  ScheduledJobLimits,
  ScheduledJobRunResult,
  ScheduledJobRunStart,
  ScheduledJobTrigger,
  ScheduledJobScheduleKind,
  defineScheduledJobRpcs,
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
  JobScheduleKind,
  type ScheduledJob as RegisteredJob,
} from '@platform/kernel';
import { RpcOutcome } from '@platform/primitives';
import {
  JobRunLog,
  JobRunner,
  JobRunResult,
  JobTrigger,
  type JobRunRecord,
} from '@platform/scheduling';

/**
 * Answers the `<service>.jobs.{list,runs,run}.v1` calls of a service from its `JobRunner` and `JobRunLog`, when its
 * contract declares them with `defineScheduledJobRpcs`. A contract without them registers nothing.
 */
@Module({})
export class ScheduledJobRpcsModule {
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
          useFactory: (runner: JobRunner, runLog: JobRunLog) =>
            new ServiceScheduledJobRpcs(runner, runLog),
          inject: [JobRunner, JobRunLog],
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
