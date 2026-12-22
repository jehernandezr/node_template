import type { Provider, Type } from '@nestjs/common';
import {
  Clock,
  ErrorDescriptor,
  IdGenerator,
  RandomSource,
} from '@platform/kernel';
import { ServiceConfig, type ServiceSettings } from '@platform/config';
import { LoggerPort } from '@platform/observability';
import { ValkeyAuthRevocationFeed } from '../auth/valkey-auth-revocation-feed.ts';
import { ValkeyAuthStateReader } from '../auth/valkey-auth-state-reader.ts';
import { ValkeyAuthStateWriter } from '../auth/valkey-auth-state-writer.ts';
import { ValkeyAuthTokenProvider } from '../valkey-auth-token-provider.ts';
import { ValkeyBloomFilterFactory } from '../valkey-bloom-filter-factory.ts';
import { ValkeyCache } from '../valkey-cache.ts';
import { ValkeyCircuit } from '../valkey-circuit.ts';
import type { ValkeyClient } from '../valkey-client.ts';
import { ValkeyClientFactory } from '../valkey-client-factory.ts';
import { ValkeyCommandExecutor } from '../valkey-command-executor.ts';
import { ValkeyConnectionResolver } from '../valkey-connection-resolver.ts';
import { ValkeyErrorTranslator } from '../valkey-error-translator.ts';
import { ValkeyHealthIndicator } from '../valkey-health-indicator.ts';
import { ValkeyJobLock } from '../valkey-job-lock.ts';
import { ValkeyReplayGuard } from '../valkey-replay-guard.ts';
import { ValkeyWriteGate } from '../valkey-write-gate.ts';
import { ValkeyKeyspace } from '../valkey-keyspace.ts';
import { ValkeyRateLimiter } from '../valkey-rate-limiter.ts';
import { ValkeyRoutingCache } from '../valkey-routing-cache.ts';
import type { ValkeyRuntimeOptions } from '../valkey-runtime-options.ts';
import { ValkeyShardDirectoryChannel } from '../valkey-shard-directory-channel.ts';
import { ValkeySubscriberOpener } from '../valkey-subscriber-opener.ts';
import { ValkeySubscriberSource } from '../valkey-subscriber-source.ts';
import { type ValkeySettings, ValkeyConfig } from '../valkey.config.ts';
import type { ValkeyModuleExtras } from './valkey-module-options.ts';
import { ValkeyLifecycle } from './valkey-lifecycle.ts';
import { VALKEY_CLIENT, VALKEY_MODULE_OPTIONS } from './valkey.tokens.ts';

/**
 * Providers of `ValkeyModule`. All are built with `useFactory` because the
 * library core has no decorators; only `ValkeyLifecycle` is a
 * Nest class.
 */
export class ValkeyProviders {
  /**
   * Builds the client and the Valkey adapters with their extras.
   * @param extras Auth token provider and runtime options.
   * @returns The providers.
   */
  static build(extras: ValkeyModuleExtras): Provider[] {
    return [
      ...(extras.authToken === undefined
        ? []
        : [
            {
              provide: ValkeyAuthTokenProvider,
              useExisting: extras.authToken,
            },
          ]),
      {
        provide: ValkeyClientFactory,
        useFactory: (
          settings: ValkeySettings,
          options: ValkeyRuntimeOptions,
          authToken: ValkeyAuthTokenProvider | undefined,
          clock: Clock,
        ) =>
          new ValkeyClientFactory(
            new ValkeyConnectionResolver(),
            settings,
            options,
            authToken,
            clock,
          ),
        inject: [
          ValkeyConfig.token,
          VALKEY_MODULE_OPTIONS,
          { token: ValkeyAuthTokenProvider, optional: true },
          Clock,
        ],
      },
      {
        provide: VALKEY_CLIENT,
        useFactory: (factory: ValkeyClientFactory) => factory.create(),
        inject: [ValkeyClientFactory],
      },
      {
        provide: ValkeyErrorTranslator,
        useFactory: () => new ValkeyErrorTranslator(),
      },
      {
        provide: ValkeyCircuit,
        useFactory: (
          options: ValkeyRuntimeOptions,
          clock: Clock,
          logger: LoggerPort | undefined,
        ) =>
          new ValkeyCircuit(
            clock,
            { ...ValkeyCircuit.DEFAULTS, ...options.circuit },
            (error) =>
              logger?.error('valkey circuit listener failed', {
                error: ErrorDescriptor.describe(error),
              }),
          ),
        inject: [
          VALKEY_MODULE_OPTIONS,
          Clock,
          { token: LoggerPort, optional: true },
        ],
      },
      {
        provide: ValkeyCommandExecutor,
        useFactory: (
          client: ValkeyClient,
          factory: ValkeyClientFactory,
          errors: ValkeyErrorTranslator,
          circuit: ValkeyCircuit,
        ) =>
          new ValkeyCommandExecutor(
            factory.commandRunner(client),
            errors,
            circuit,
          ),
        inject: [
          VALKEY_CLIENT,
          ValkeyClientFactory,
          ValkeyErrorTranslator,
          ValkeyCircuit,
        ],
      },
      {
        provide: ValkeyKeyspace,
        useFactory: (valkey: ValkeySettings, service: ServiceSettings) =>
          ValkeyKeyspace.fromSettings(valkey, service.SERVICE_NAME),
        inject: [ValkeyConfig.token, ServiceConfig.token],
      },
      {
        provide: ValkeySubscriberSource,
        useFactory: (factory: ValkeyClientFactory) =>
          new ValkeySubscriberSource(new ValkeySubscriberOpener(factory)),
        inject: [ValkeyClientFactory],
      },
      {
        provide: ValkeyCache,
        useFactory: (
          executor: ValkeyCommandExecutor,
          keyspace: ValkeyKeyspace,
        ) => new ValkeyCache(executor, keyspace),
        inject: [ValkeyCommandExecutor, ValkeyKeyspace],
      },
      {
        provide: ValkeyRateLimiter,
        useFactory: (
          executor: ValkeyCommandExecutor,
          keyspace: ValkeyKeyspace,
          clock: Clock,
        ) => new ValkeyRateLimiter(executor, keyspace, clock),
        inject: [ValkeyCommandExecutor, ValkeyKeyspace, Clock],
      },
      {
        provide: ValkeyRoutingCache,
        useFactory: (
          executor: ValkeyCommandExecutor,
          keyspace: ValkeyKeyspace,
        ) => new ValkeyRoutingCache(executor, keyspace),
        inject: [ValkeyCommandExecutor, ValkeyKeyspace],
      },
      {
        provide: ValkeyShardDirectoryChannel,
        useFactory: (
          executor: ValkeyCommandExecutor,
          subscribers: ValkeySubscriberSource,
          keyspace: ValkeyKeyspace,
          logger: LoggerPort | undefined,
        ) =>
          new ValkeyShardDirectoryChannel(
            executor,
            subscribers,
            keyspace,
            (error) =>
              logger?.error('shard directory change not delivered', {
                error: ErrorDescriptor.describe(error),
              }),
          ),
        inject: [
          ValkeyCommandExecutor,
          ValkeySubscriberSource,
          ValkeyKeyspace,
          { token: LoggerPort, optional: true },
        ],
      },
      {
        provide: ValkeyAuthStateReader,
        useFactory: (executor: ValkeyCommandExecutor, clock: Clock) =>
          new ValkeyAuthStateReader(executor, clock),
        inject: [ValkeyCommandExecutor, Clock],
      },
      {
        provide: ValkeyAuthStateWriter,
        useFactory: (executor: ValkeyCommandExecutor, clock: Clock) =>
          new ValkeyAuthStateWriter(executor, clock),
        inject: [ValkeyCommandExecutor, Clock],
      },
      {
        provide: ValkeyAuthRevocationFeed,
        useFactory: (
          subscribers: ValkeySubscriberSource,
          logger: LoggerPort | undefined,
        ) =>
          new ValkeyAuthRevocationFeed(subscribers, (error) =>
            logger?.error('auth revocation not delivered', {
              error: ErrorDescriptor.describe(error),
            }),
          ),
        inject: [ValkeySubscriberSource, { token: LoggerPort, optional: true }],
      },
      {
        provide: ValkeyBloomFilterFactory,
        useFactory: (
          executor: ValkeyCommandExecutor,
          keyspace: ValkeyKeyspace,
          ids: IdGenerator,
        ) => new ValkeyBloomFilterFactory(executor, keyspace, ids),
        inject: [ValkeyCommandExecutor, ValkeyKeyspace, IdGenerator],
      },
      {
        provide: ValkeyJobLock,
        useFactory: (
          executor: ValkeyCommandExecutor,
          keyspace: ValkeyKeyspace,
          random: RandomSource,
        ) => new ValkeyJobLock(executor, keyspace, random),
        inject: [ValkeyCommandExecutor, ValkeyKeyspace, RandomSource],
      },
      {
        provide: ValkeyReplayGuard,
        useFactory: (
          executor: ValkeyCommandExecutor,
          keyspace: ValkeyKeyspace,
        ) => new ValkeyReplayGuard(executor, keyspace),
        inject: [ValkeyCommandExecutor, ValkeyKeyspace],
      },
      {
        provide: ValkeyWriteGate,
        useFactory: (
          executor: ValkeyCommandExecutor,
          keyspace: ValkeyKeyspace,
        ) => new ValkeyWriteGate(executor, keyspace),
        inject: [ValkeyCommandExecutor, ValkeyKeyspace],
      },
      {
        provide: ValkeyHealthIndicator,
        useFactory: (executor: ValkeyCommandExecutor) =>
          new ValkeyHealthIndicator(executor),
        inject: [ValkeyCommandExecutor],
      },
      ValkeyLifecycle,
    ];
  }

  /**
   * What other modules receive: the client, the adapters by class and the health indicator.
   * @returns The exported tokens.
   */
  static exports(): Array<symbol | Type<unknown>> {
    return [
      VALKEY_CLIENT,
      ValkeyCircuit,
      ValkeyCommandExecutor,
      ValkeyKeyspace,
      ValkeyErrorTranslator,
      ValkeyCache,
      ValkeyRateLimiter,
      ValkeyRoutingCache,
      ValkeyShardDirectoryChannel,
      ValkeyAuthStateReader,
      ValkeyAuthStateWriter,
      ValkeyAuthRevocationFeed,
      ValkeyBloomFilterFactory,
      ValkeyJobLock,
      ValkeyReplayGuard,
      ValkeyWriteGate,
      ValkeyHealthIndicator,
      ValkeySubscriberSource,
    ];
  }
}
