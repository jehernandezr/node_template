import { Module, type DynamicModule, type Provider } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { Clock, JobLock, RandomSource } from '@platform/kernel';
import {
  AlarmMetricsPort,
  type LoggerPort,
  type MetricsPort,
} from '@platform/observability';
import { InMemoryJobRunLog } from '../in-memory-job-run-log.ts';
import { JobRunLog } from '../job-run-log.ts';
import { InMemoryOneOffJobs } from '../in-memory-one-off-jobs.ts';
import { OneOffJobDispatcher } from '../one-off-job-dispatcher.ts';
import { OneOffJobs } from '../one-off-jobs.ts';
import { InProcessJobLock } from '../locks/in-process-job-lock.ts';
import { JobRunner } from '../job-runner.ts';
import { JobLifecycle } from './job-lifecycle.ts';
import {
  SchedulingModuleClass,
  type SchedulingModuleAsyncOptions,
} from './scheduling.module-definition.ts';
import type {
  SchedulingModuleExtras,
  SchedulingModuleOptions,
} from './scheduling-module-options.ts';

/**
 * Provides `JobRunner`, `JobLock`, `JobRunLog` and `OneOffJobs`, registers the `ScheduledJob`s and `OneOffJobHandler`s
 * that other modules declare, and runs the `OneOffJobDispatcher`. It is global because it is registered once at the root and the libraries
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
        SchedulingModule.runnerProvider(extras.logger, extras.metrics),
        JobLifecycle,
      ],
      exports: [JobRunner, JobLock, JobRunLog, OneOffJobs],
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
