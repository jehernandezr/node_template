import { Module, type DynamicModule, type Provider } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { Clock, IdGenerator, JobLock, RandomSource } from '@platform/kernel';
import {
  AlarmMetricsPort,
  type LoggerPort,
  type MetricsPort,
} from '@platform/observability';
import { InMemoryJobRunLog } from '../in-memory-job-run-log.ts';
import { JobRunLog } from '../job-run-log.ts';
import { InMemoryLongJobs } from '../in-memory-long-jobs.ts';
import { InMemoryOneOffJobs } from '../in-memory-one-off-jobs.ts';
import { LongJobRunner } from '../long-job-runner.ts';
import { LongJobTasks } from '../long-job-tasks.ts';
import { LongJobs } from '../long-jobs.ts';
import { OneOffJobDispatcher } from '../one-off-job-dispatcher.ts';
import { OneOffJobs } from '../one-off-jobs.ts';
import { InProcessJobLock } from '../locks/in-process-job-lock.ts';
import { JobRunner } from '../job-runner.ts';
import { JobLifecycle } from './job-lifecycle.ts';
import { SCHEDULING_OPTIONS } from './scheduling.module-definition.ts';
import {
  SchedulingModuleClass,
  type SchedulingModuleAsyncOptions,
} from './scheduling.module-definition.ts';
import type {
  SchedulingModuleExtras,
  SchedulingModuleOptions,
} from './scheduling-module-options.ts';

/**
 * Provides `JobRunner`, `JobLock`, `JobRunLog`, `OneOffJobs` and `LongJobs`, registers the `ScheduledJob`s,
 * `OneOffJobHandler`s and `LongJobHandler`s that other modules declare, and runs the `OneOffJobDispatcher` and the
 * `LongJobRunner`, which starts the task of a job placed in one through the `LongJobTasks` a global module provides,
 * such as `AwsModule`, when there is one. It is global because it is registered once at the root and the libraries
 * inject `JobRunner` without importing this module.
 */
@Module({})
export class SchedulingModule {
  /**
   * Registers the module with options known when composing.
   * @param options Scheduling options and the logger, metrics and lock adapters.
   * @returns The global module that provides `JobRunner` and `JobLock`.
   */
  static forRoot(
    options: SchedulingModuleOptions & SchedulingModuleExtras,
  ): DynamicModule {
    return SchedulingModule.complete(
      SchedulingModuleClass.forRoot(options),
      options,
    );
  }

  /**
   * Registers the module with options built by a factory, usually from configuration.
   * @param options Factory of the scheduling options and the logger, metrics and lock adapters.
   * @returns The global module that provides `JobRunner` and `JobLock`.
   */
  static forRootAsync(
    options: SchedulingModuleAsyncOptions & SchedulingModuleExtras,
  ): DynamicModule {
    return SchedulingModule.complete(
      SchedulingModuleClass.forRootAsync(options),
      options,
    );
  }

  private static complete(
    base: DynamicModule,
    extras: SchedulingModuleExtras,
  ): DynamicModule {
    return {
      ...base,
      module: SchedulingModule,
      global: true,
      imports: [...(base.imports ?? []), DiscoveryModule],
      providers: [
        ...(base.providers ?? []),
        SchedulingModule.lockProvider(extras),
        extras.runLog === undefined
          ? { provide: JobRunLog, useValue: new InMemoryJobRunLog() }
          : { provide: JobRunLog, useExisting: extras.runLog },
        extras.oneOffJobs === undefined
          ? {
              provide: OneOffJobs,
              useFactory: (random: RandomSource) =>
                new InMemoryOneOffJobs(random),
              inject: [RandomSource],
            }
          : { provide: OneOffJobs, useExisting: extras.oneOffJobs },
        {
          provide: OneOffJobDispatcher,
          useFactory: (jobs: OneOffJobs, clock: Clock, logger: LoggerPort) =>
            new OneOffJobDispatcher(jobs, clock, logger),
          inject: [OneOffJobs, Clock, extras.logger],
        },
        extras.longJobs === undefined
          ? {
              provide: LongJobs,
              useFactory: (ids: IdGenerator) => new InMemoryLongJobs(ids),
              inject: [IdGenerator],
            }
          : { provide: LongJobs, useExisting: extras.longJobs },
        {
          provide: LongJobRunner,
          useFactory: (
            jobs: LongJobs,
            clock: Clock,
            logger: LoggerPort,
            options: SchedulingModuleOptions,
            tasks: LongJobTasks | null | undefined,
          ) =>
            new LongJobRunner(
              jobs,
              clock,
              logger,
              options.longJobConcurrency ?? 1,
              tasks ?? null,
            ),
          inject: [
            LongJobs,
            Clock,
            extras.logger,
            SCHEDULING_OPTIONS,
            { token: LongJobTasks, optional: true },
          ],
        },
        SchedulingModule.runnerProvider(extras.logger, extras.metrics),
        JobLifecycle,
      ],
      exports: [JobRunner, JobLock, JobRunLog, OneOffJobs, LongJobs],
    };
  }

  private static lockProvider(extras: SchedulingModuleExtras): Provider {
    if (extras.lock !== undefined) {
      return { provide: JobLock, useExisting: extras.lock };
    }
    return {
      provide: JobLock,
      useFactory: (clock: Clock, random: RandomSource) =>
        new InProcessJobLock(clock, random),
      inject: [Clock, RandomSource],
    };
  }

  private static runnerProvider(
    loggerToken: SchedulingModuleExtras['logger'],
    metricsToken: SchedulingModuleExtras['metrics'],
  ): Provider {
    return {
      provide: JobRunner,
      useFactory: (
        clock: Clock,
        random: RandomSource,
        lock: JobLock,
        logger: LoggerPort,
        metrics: MetricsPort,
        alarms: AlarmMetricsPort | null,
        runLog: JobRunLog,
      ) =>
        new JobRunner(
          clock,
          random,
          lock,
          logger,
          metrics,
          alarms ?? undefined,
          runLog,
        ),
      inject: [
        Clock,
        RandomSource,
        JobLock,
        loggerToken,
        metricsToken,
        { token: AlarmMetricsPort, optional: true },
        JobRunLog,
      ],
    };
  }
}
