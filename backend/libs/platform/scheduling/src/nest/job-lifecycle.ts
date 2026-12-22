import { Inject, Injectable } from '@nestjs/common';
import type { OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { DiscoveryService } from '@nestjs/core';
import { ScheduledJob } from '@platform/kernel';
import { JobRunner } from '../job-runner.ts';
import { LongJobHandler } from '../long-job-handler.ts';
import { LongJobRunner } from '../long-job-runner.ts';
import { OneOffJobDispatcher } from '../one-off-job-dispatcher.ts';
import { OneOffJobHandler } from '../one-off-job-handler.ts';
import { SchedulingMode } from '../scheduling-mode.enum.ts';
import { SCHEDULING_OPTIONS } from './scheduling.module-definition.ts';
import type { SchedulingModuleOptions } from './scheduling-module-options.ts';

/**
 * Registers in the `JobRunner` all the providers that are `ScheduledJob`, in the `OneOffJobDispatcher` those that are
 * `OneOffJobHandler` and in the `LongJobRunner` those that are `LongJobHandler`, without their module importing the
 * scheduling one, and starts or stops the runners with the app. The long jobs stop first and go back to the queue.
 *
 * It stops in `onModuleDestroy` and not in `beforeApplicationShutdown` because Nest
 * calls all the `onModuleDestroy` hooks first: a running job would still find
 * the connections it uses closed. Nest destroys global modules last and
 * in reverse import order, so `SchedulingModule` is imported
 * after the modules whose resources the jobs use (Valkey, AWS, persistence).
 */
@Injectable()
export class JobLifecycle implements OnApplicationBootstrap, OnModuleDestroy {
  private static readonly DEFAULT_GRACE_MS = 10_000;

  private readonly registered = new Set<ScheduledJob>();

  constructor(
    private readonly discovery: DiscoveryService,
    private readonly runner: JobRunner,
    private readonly dispatcher: OneOffJobDispatcher,
    private readonly longJobs: LongJobRunner,
    @Inject(SCHEDULING_OPTIONS)
    private readonly options: SchedulingModuleOptions,
  ) {}

  onApplicationBootstrap(): void {
    for (const wrapper of this.discovery.getProviders()) {
      const instance: unknown = wrapper.instance;
      if (instance instanceof ScheduledJob && !this.registered.has(instance)) {
        this.registered.add(instance);
        this.runner.register(instance);
      }
      if (instance instanceof OneOffJobHandler) {
        this.dispatcher.register(instance);
      }
      if (instance instanceof LongJobHandler) {
        this.longJobs.register(instance);
      }
    }
    if (
      (this.options.mode ?? SchedulingMode.InProcess) ===
      SchedulingMode.InProcess
    ) {
      this.runner.start();
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.longJobs.stop();
    await this.runner.stop(
      this.options.shutdownGraceMs ?? JobLifecycle.DEFAULT_GRACE_MS,
    );
  }
}
