import type { Provider } from '@nestjs/common';
import { CallResolver, InternalClient } from '@platform/internal-api';
import {
  Clock,
  IdGenerator,
  RandomSource,
  TransactionManager,
} from '@platform/kernel';
import {
  AlarmMetricsPort,
  LoggerPort,
  RequestContextStore,
  TenantContext,
  TraceContextRestorer,
  Tracing,
} from '@platform/observability';
import { CallOutcomeFactory, FailureClassifier } from '@platform/primitives';
import { CallInvoker } from '../call-invoker.ts';
import { InternalClientInvoker } from '../internal-client-invoker.ts';
import { SagaDirectory } from '../saga-directory.ts';
import { SagaManager } from '../saga-manager.ts';
import { SagaRecoveryJob } from '../saga-recovery-job.ts';
import { SagaRetentionJob } from '../saga-retention-job.ts';
import { SagaSettings } from '../saga-settings.ts';
import { SagaStore } from '../saga-store.ts';
import {
  SAGA_MODULE_OPTIONS,
  type SagaModuleExtras,
  type SagaModuleOptions,
} from './saga.module.ts';

/** The providers of `SagaModule.forRoot`: the settings, the adapters, the manager and the two jobs. */
export class SagaProviders {
  /**
   * Builds the providers for the given adapters.
   * @param extras Store, invoker, randomness and directory.
   * @returns The providers.
   */
  static build(extras: SagaModuleExtras): Provider[] {
    const { store } = extras as Required<Pick<SagaModuleExtras, 'store'>>;
    return [
      ...(extras.random === undefined
        ? []
        : [{ provide: RandomSource, useExisting: extras.random }]),
      ...(extras.directory === undefined
        ? []
        : [{ provide: SagaDirectory, useExisting: extras.directory }]),
      { provide: SagaStore, useExisting: store },
      extras.invoker === undefined
        ? {
            provide: CallInvoker,
            useFactory: (client: InternalClient) =>
              new InternalClientInvoker(client),
            inject: [InternalClient],
          }
        : { provide: CallInvoker, useExisting: extras.invoker },
      {
        provide: SagaSettings,
        useFactory: (
          options: SagaModuleOptions,
          random: RandomSource,
          ids: IdGenerator,
        ) =>
          new SagaSettings(
            { ...options, owner: options.owner ?? ids.next().toString() },
            random,
          ),
        inject: [SAGA_MODULE_OPTIONS, RandomSource, IdGenerator],
      },
      SagaProviders.manager(),
      {
        provide: SagaRecoveryJob,
        useFactory: (
          sagas: SagaManager,
          store: SagaStore,
          settings: SagaSettings,
          clock: Clock,
          logger?: LoggerPort,
        ) =>
          new SagaRecoveryJob({
            sagas,
            store,
            settings,
            clock,
            ...(logger === undefined ? {} : { logger }),
          }),
        inject: [
          SagaManager,
          SagaStore,
          SagaSettings,
          Clock,
          { token: LoggerPort, optional: true },
        ],
      },
      {
        provide: SagaRetentionJob,
        useFactory: (store: SagaStore, settings: SagaSettings, clock: Clock) =>
          new SagaRetentionJob(store, settings, clock),
        inject: [SagaStore, SagaSettings, Clock],
      },
    ];
  }

  private static manager(): Provider {
    return {
      provide: SagaManager,
      useFactory: (
        store: SagaStore,
        invoker: CallInvoker,
        settings: SagaSettings,
        clock: Clock,
        ids: IdGenerator,
        tracing: Tracing,
        restorer: TraceContextRestorer,
        failures: FailureClassifier,
        directory?: SagaDirectory,
        requestContext?: RequestContextStore,
        transactions?: TransactionManager,
        alarms?: AlarmMetricsPort,
        logger?: LoggerPort,
      ) =>
        new SagaManager({
          store,
          invoker,
          settings,
          clock,
          ids,
          tracing,
          restorer,
          resolver: new CallResolver(),
          outcomes: new CallOutcomeFactory(failures),
          ...(invoker.contracts === undefined
            ? {}
            : { contracts: invoker.contracts }),
          ...(directory === undefined ? {} : { directory }),
          ...(requestContext === undefined
            ? {}
            : { requestContext, tenants: new TenantContext(requestContext) }),
          ...(transactions === undefined ? {} : { transactions }),
          ...(alarms === undefined ? {} : { alarms }),
          ...(logger === undefined ? {} : { logger }),
        }),
      inject: [
        SagaStore,
        CallInvoker,
        SagaSettings,
        Clock,
        IdGenerator,
        Tracing,
        TraceContextRestorer,
        FailureClassifier,
        { token: SagaDirectory, optional: true },
        { token: RequestContextStore, optional: true },
        { token: TransactionManager, optional: true },
        { token: AlarmMetricsPort, optional: true },
        { token: LoggerPort, optional: true },
      ],
    };
  }
}
