import { Module, type DynamicModule, type Provider } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Clock, TransactionManager } from '@platform/kernel';
import { MessageBus } from '@platform/messaging';
import { LoggerPort, RequestContextStore } from '@platform/observability';
import { BufferedUsageRecorder } from '../buffered-usage-recorder.ts';
import { InMemoryUsageCounterStore } from '../in-memory-usage-counter-store.ts';
import { UsageCounterStore } from '../usage-counter-store.ts';
import { UsageFlushJob } from '../usage-flush.job.ts';
import { UsageRecorder } from '../usage-recorder.ts';
import { UsageWindowClock } from '../usage-window-clock.ts';
import { ApiCallMeteringInterceptor } from './api-call-metering.interceptor.ts';
import type { MeteringModuleOptions } from './metering-module-options.ts';

/**
 * Usage metering toward billing: counts the API calls of service accounts, offers `UsageRecorder`
 * to the use cases and runs `UsageFlushJob`, which `SchedulingModule` discovers. The service declares the
 * billing contract among its peers so the topology knows the command queue.
 */
@Module({})
export class MeteringModule {
  /**
   * Registers the usage recorder, its counter store and the flush job.
   * @param options Counter store adapter and flush settings.
   * @returns The global module.
   */
  static forRoot(options: MeteringModuleOptions): DynamicModule {
    return {
      module: MeteringModule,
      global: true,
      providers: [
        MeteringModule.countersProvider(options),
        {
          provide: UsageWindowClock,
          useFactory: (clock: Clock) => new UsageWindowClock(clock),
          inject: [Clock],
        },
        {
          provide: UsageRecorder,
          useFactory: (
            counters: UsageCounterStore,
            windows: UsageWindowClock,
          ) => new BufferedUsageRecorder(counters, windows),
          inject: [UsageCounterStore, UsageWindowClock],
        },
        {
          provide: UsageFlushJob,
          useFactory: (
            counters: UsageCounterStore,
            windows: UsageWindowClock,
            bus: MessageBus,
            transactions: TransactionManager,
            context: RequestContextStore,
            logger: LoggerPort,
          ) =>
            new UsageFlushJob({
              service: options.service,
              counters,
              windows,
              bus,
              transactions,
              context,
              logger,
            }),
          inject: [
            UsageCounterStore,
            UsageWindowClock,
            MessageBus,
            TransactionManager,
            RequestContextStore,
            LoggerPort,
          ],
        },
        { provide: APP_INTERCEPTOR, useClass: ApiCallMeteringInterceptor },
      ],
      exports: [UsageRecorder, UsageFlushJob],
    };
  }

  private static countersProvider(options: MeteringModuleOptions): Provider {
    return options.counters === undefined
      ? {
          provide: UsageCounterStore,
          useValue: new InMemoryUsageCounterStore(),
        }
      : { provide: UsageCounterStore, useExisting: options.counters };
  }
}
