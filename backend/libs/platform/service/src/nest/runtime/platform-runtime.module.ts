import { Module, type DynamicModule, type Provider } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import {
  ValkeyBloomFilterFactory,
  ValkeyCache,
  ValkeyJobLock,
  ValkeyRateLimiter,
} from '@platform/adapters-valkey';
import { ConfigModule } from '@platform/config/nest';
import { BloomModule } from '@platform/bloom/nest';
import { CacheModule } from '@platform/cache/nest';
import { FlagStore, LogLevelFlagJob } from '@platform/flags';
import { FlagsModule } from '@platform/flags/nest';
import { CriteriaModule } from '@platform/criteria/nest';
import { KernelModule } from '@platform/kernel/nest';
import { Clock, TransactionManager } from '@platform/kernel';
import {
  LoggerPort,
  LogLevelOverride,
  MetricsPort,
  Tracing,
} from '@platform/observability';
import { ObservabilityModule } from '@platform/observability/nest';
import { FailureClassifier } from '@platform/primitives';
import { RateLimitModule } from '@platform/rate-limit/nest';
import { ResilienceModule } from '@platform/resilience/nest';
import {
  TypeOrmJobRunLog,
  TypeOrmLongJobs,
  TypeOrmOneOffJobs,
  TypeOrmFlagRules,
} from '@platform/adapters-postgres';
import { SchedulingMode } from '@platform/scheduling';
import { SchedulingModule } from '@platform/scheduling/nest';
import { PlatformFailureClassifier } from '../../failures/platform-failure-classifier.ts';
import {
  RegionsConfig,
  ServiceRegions,
  type RegionsSettings,
} from '../../regions/regions.config.ts';
import { HealthModule } from '../health/health.module.ts';
import type { ServiceDefinition } from '../../service-definition.ts';
import { UseCaseRunner } from '../../use-case-runner.ts';
import type {
  PlatformRuntimeOptions,
  RuntimeAdapters,
} from './platform-runtime-options.ts';
import { AdapterCapability } from './adapter-capability.ts';
import { DatabaseIamAuth } from './database-iam-auth.ts';
import { InternalApiCapability } from './internal-api-capability.ts';
import { ReconciliationRpcsModule } from './reconciliation-rpcs.module.ts';
import { ScheduledJobRpcsModule } from './scheduled-job-rpcs.module.ts';
import { FeatureFlagRpcsModule } from './feature-flag-rpcs.module.ts';
import { LocalOnlyAdapters } from './local-only-adapters.ts';
import { MessagingCapability } from './messaging-capability.ts';
import { PersistenceCapability } from './persistence-capability.ts';
import { RoutingCacheCircuitBridge } from './routing-cache-circuit-bridge.ts';
import { RuntimeAdapterSelector } from './runtime-adapter-selector.ts';

/**
 * Composition of the platform library modules for a service: configuration,
 * observability, resilience, adapters, persistence, sharding, cache, rate limiting, feature flags,
 * Bloom, messaging, internal API, jobs and health. Each capability with choices of its own composes its
 * modules in its own class: `AdapterCapability`, `PersistenceCapability`, `MessagingCapability` and
 * `InternalApiCapability`.
 *
 * The order of `imports` sets the shutdown. Nest destroys modules in reverse order, so what
 * closes resources (AWS, Valkey, persistence) goes first and what generates work (relay, jobs,
 * internal API) goes after. Outside `local`, `LocalOnlyAdapters` stops the start when a platform port
 * resolves to an adapter that keeps its state in one process.
 */
@Module({})
export class PlatformRuntimeModule {
  /**
   * Composes the platform runtime of a service: configuration, observability, persistence, messaging and jobs.
   * @param definition Service definition.
   * @param options Environment and adapter overrides.
   * @returns The module.
   */
  static forService(
    definition: ServiceDefinition,
    options: PlatformRuntimeOptions,
  ): DynamicModule {
    const adapters = new RuntimeAdapterSelector().select(
      options.env,
      options.adapters,
    );
    const databaseIam = DatabaseIamAuth.required(
      definition.name,
      options.env,
      adapters.aws,
    );
    const adapterModules = new AdapterCapability(
      definition.name,
      options.env,
      adapters,
      databaseIam,
    );
    const messaging = new MessagingCapability(
      definition,
      adapters,
      options.publisher,
    );
    const ownPublishers = messaging.ownPublishers();
    const deliveryProviders = messaging.deliveryProviders();

    return {
      module: PlatformRuntimeModule,
      global: true,
      imports: [
        KernelModule,
        CriteriaModule,
        ConfigModule.forRoot({
          schema: definition.configSchema,
          env: options.env,
        }),
        ConfigModule.forFeature(RegionsConfig),
        ObservabilityModule.forRoot(
          options.telemetry === undefined
            ? {}
            : { telemetry: options.telemetry },
        ),
        ResilienceModule.forRoot({ metrics: MetricsPort }),
        ...adapterModules.modules(),
        ...new PersistenceCapability(
          definition,
          options.env,
          adapters,
          databaseIam,
        ).modules(),
        ...PlatformRuntimeModule.sharedStateModules(adapters),
        FlagsModule.forRoot({ rules: TypeOrmFlagRules }),
        messaging.module(),
        new InternalApiCapability(definition, adapters).module(),
        ScheduledJobRpcsModule.forContract(definition.contract),
        FeatureFlagRpcsModule.forContract(definition.contract),
        ReconciliationRpcsModule.forContract(definition.contract),
        SchedulingModule.forRoot({
          mode: options.schedulingMode ?? SchedulingMode.InProcess,
          logger: LoggerPort,
          metrics: MetricsPort,
          runLog: TypeOrmJobRunLog,
          oneOffJobs: TypeOrmOneOffJobs,
          longJobs: TypeOrmLongJobs,
          ...(adapters.valkey ? { lock: ValkeyJobLock } : {}),
        }),
        ...messaging.consumers(options.env, options.queueConsumption),
        HealthModule,
      ],
      providers: [
        ...(adapters.valkey ? [RoutingCacheCircuitBridge] : []),
        PlatformRuntimeModule.failureClassifierProvider(),
        PlatformRuntimeModule.useCaseRunnerProvider(),
        PlatformRuntimeModule.regionsProvider(),
        PlatformRuntimeModule.logLevelFlagProvider(),
        PlatformRuntimeModule.localOnlyAdaptersProvider(
          LocalOnlyAdapters.environmentOf(options.env),
        ),
        ...ownPublishers,
        ...deliveryProviders,
      ],
      exports: [
        FailureClassifier,
        UseCaseRunner,
        ServiceRegions,
        ...ownPublishers,
        ...deliveryProviders.map((provider) => provider.provide),
      ],
    };
  }

  /** Cache, rate limiting and Bloom filters, in Valkey when it is registered. */
  private static sharedStateModules(
    adapters: RuntimeAdapters,
  ): DynamicModule[] {
    return [
      CacheModule.forRoot({
        metrics: MetricsPort,
        ...(adapters.valkey ? { store: ValkeyCache } : {}),
      }),
      RateLimitModule.forRoot({
        degradeLocally: adapters.valkey,
        metrics: MetricsPort,
        logger: LoggerPort,
        ...(adapters.valkey ? { limiter: ValkeyRateLimiter } : {}),
      }),
      BloomModule.forRoot(
        adapters.valkey ? { factory: ValkeyBloomFilterFactory } : {},
      ),
    ];
  }

  /** The job that applies the `log-level` flag to the logger of the process. */
  private static logLevelFlagProvider(): Provider {
    return {
      provide: LogLevelFlagJob,
      useFactory: (
        store: FlagStore,
        override: LogLevelOverride,
        logger: LoggerPort,
      ) => new LogLevelFlagJob(store, override, logger),
      inject: [FlagStore, LogLevelOverride, LoggerPort],
    };
  }

  private static regionsProvider(): Provider {
    return {
      provide: ServiceRegions,
      useFactory: (settings: RegionsSettings) => new ServiceRegions(settings),
      inject: [RegionsConfig.token],
    };
  }

  /** The start-up check of the bound ports, for the environment the process runs in. */
  private static localOnlyAdaptersProvider(environment: string): Provider {
    return {
      provide: LocalOnlyAdapters,
      useFactory: (moduleRef: ModuleRef) =>
        new LocalOnlyAdapters(moduleRef, environment),
      inject: [ModuleRef],
    };
  }

  /** The classifier with the Postgres, AWS and Valkey rules, for the internal API and the consumers. */
  private static failureClassifierProvider(): Provider {
    return {
      provide: FailureClassifier,
      useFactory: () => new PlatformFailureClassifier(),
    };
  }

  /** `UseCaseRunner` has no decorators so the core does not import NestJS; that is why it is built with a factory. */
  private static useCaseRunnerProvider(): Provider {
    return {
      provide: UseCaseRunner,
      useFactory: (
        tracing: Tracing,
        metrics: MetricsPort,
        transactions: TransactionManager,
        clock: Clock,
      ) => new UseCaseRunner(tracing, metrics, transactions, clock),
      inject: [Tracing, MetricsPort, TransactionManager, Clock],
    };
  }
}
