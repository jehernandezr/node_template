import { Module, type DynamicModule, type Provider } from '@nestjs/common';
import { AccessTokenVerifier, AuthStateReader } from '@platform/auth';
import { HttpConfig, type HttpSettings } from '@platform/http';
import { Clock, IdGenerator } from '@platform/kernel';
import { LoggerPort } from '@platform/observability';
import { AppConfig } from '@platform/config';
import { ConfigModule } from '@platform/config/nest';
import { AuthStateStreamRevocations } from '../auth/auth-state-stream-revocations.ts';
import { InMemoryPresenceTracker } from '../presence/in-memory-presence-tracker.ts';
import { PresenceTracker } from '../presence/presence-tracker.ts';
import { TenantTopicAuthorizer } from '../auth/tenant-topic-authorizer.ts';
import { TopicAuthorizer } from '../auth/topic-authorizer.ts';
import { RealtimeComponents } from '../realtime-components.ts';
import { RealtimeConfig, type RealtimeSettings } from '../realtime.config.ts';
import { RealtimePublisher } from '../realtime-publisher.ts';
import { RealtimeConnections } from '../session/realtime-connections.ts';
import { InMemoryRealtimeStream } from '../stream/in-memory-realtime-stream.ts';
import { RealtimeStream } from '../stream/realtime-stream.ts';
import { RealtimeLifecycle } from './realtime-lifecycle.ts';
import { RealtimeTransports } from './realtime-transports.ts';
import type { Type } from '@nestjs/common';

export interface RealtimeModuleOptions {
  /** `GET` route of the SSE stream, for example `/v1/notifications/stream`. */
  readonly ssePath: string;
  /** Socket.IO namespace, for example `/notifications`. */
  readonly socketNamespace: string;
  /** Provided by another global module, such as `ValkeyRealtimeStream`. Defaults to `InMemoryRealtimeStream`, valid only with a single instance. */
  readonly stream?: Type<RealtimeStream>;
  /** Defaults to `InMemoryPresenceTracker`, valid only with a single instance. */
  readonly presence?: Type<PresenceTracker>;
  /**
   * Who may follow which broadcast topic, provided by another global module. Defaults to
   * `TenantTopicAuthorizer`: any topic of the principal's tenant.
   */
  readonly topicAuthorizer?: Type<TopicAuthorizer>;
  /**
   * Whether this process serves connections. Without transports the module only publishes: that is how the service that
   * decides what to send mounts it when another process, such as the `realtime` entry of `notifications`, serves the connections.
   */
  readonly serveConnections: (config: AppConfig) => boolean;
}

/**
 * Realtime for a service: `RealtimePublisher` for whoever decides what to send and, with `serveConnections`,
 * the `REALTIME_TRANSPORTS` transports mounted on the process's HTTP server. Needs `AuthModule`
 * to verify the connections' tokens.
 */
@Module({})
export class RealtimeModule {
  /**
   * Registers the real-time transports, stream and presence with their adapters.
   * @param options Transports, endpoints and adapters.
   * @returns The module.
   */
  static forRoot(options: RealtimeModuleOptions): DynamicModule {
    return {
      module: RealtimeModule,
      global: true,
      imports: [
        ConfigModule.forFeature(RealtimeConfig),
        ConfigModule.forFeature(HttpConfig),
      ],
      providers: [
        RealtimeModule.storeProvider(RealtimeStream, options.stream, {
          useFactory: (settings: RealtimeSettings) =>
            new InMemoryRealtimeStream(settings.REALTIME_STREAM_RETAINED),
          inject: [RealtimeConfig.token],
        }),
        RealtimeModule.storeProvider(PresenceTracker, options.presence, {
          useFactory: (clock: Clock) => new InMemoryPresenceTracker(clock),
          inject: [Clock],
        }),
        RealtimeModule.storeProvider(TopicAuthorizer, options.topicAuthorizer, {
          useFactory: () => new TenantTopicAuthorizer(),
        }),
        {
          provide: RealtimePublisher,
          useFactory: (
            stream: RealtimeStream,
            presence: PresenceTracker,
            logger: LoggerPort,
          ) => new RealtimePublisher(stream, presence, logger),
          inject: [RealtimeStream, PresenceTracker, LoggerPort],
        },
        {
          provide: RealtimeConnections,
          useFactory: (
            stream: RealtimeStream,
            presence: PresenceTracker,
            state: AuthStateReader,
            ids: IdGenerator,
            clock: Clock,
            logger: LoggerPort,
            settings: RealtimeSettings,
            topicAuthorizer: TopicAuthorizer,
          ) =>
            new RealtimeConnections(
              stream,
              presence,
              new AuthStateStreamRevocations(state),
              ids,
              clock,
              logger,
              settings.REALTIME_HEARTBEAT,
              settings.REALTIME_MAX_CONNECTIONS,
              topicAuthorizer,
            ),
          inject: [
            RealtimeStream,
            PresenceTracker,
            AuthStateReader,
            IdGenerator,
            Clock,
            LoggerPort,
            RealtimeConfig.token,
            TopicAuthorizer,
          ],
        },
        {
          provide: RealtimeTransports,
          useFactory: (
            config: AppConfig,
            settings: RealtimeSettings,
            http: HttpSettings,
            verifier: AccessTokenVerifier,
            connections: RealtimeConnections,
          ) => {
            if (!options.serveConnections(config)) {
              return new RealtimeTransports([]);
            }
            const components = new RealtimeComponents(settings);
            return new RealtimeTransports(
              components.transports(
                connections,
                components.authenticator(verifier),
                {
                  ssePath: options.ssePath,
                  socketNamespace: options.socketNamespace,
                  allowedOrigins: http.WEB_ORIGINS,
                },
              ),
            );
          },
          inject: [
            AppConfig,
            RealtimeConfig.token,
            HttpConfig.token,
            AccessTokenVerifier,
            RealtimeConnections,
          ],
        },
        RealtimeLifecycle,
      ],
      exports: [RealtimePublisher, RealtimeStream, PresenceTracker],
    };
  }

  /** The adapter the service asks for, already provided by its module (`ValkeyModule`), or the single-process in-memory one. */
  private static storeProvider<T>(
    token: abstract new (...args: never[]) => T,
    adapter: (new (...args: never[]) => T) | undefined,
    fallback: Omit<Extract<Provider, { useFactory: unknown }>, 'provide'>,
  ): Provider {
    return adapter === undefined
      ? { provide: token, ...fallback }
      : { provide: token, useExisting: adapter };
  }
}
