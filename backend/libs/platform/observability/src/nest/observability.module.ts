import { AppConfig, ServiceConfig } from '@platform/config';
import { ConfigModule } from '@platform/config/nest';
import { Clock, IdGenerator, RandomSource } from '@platform/kernel';
import { Global, Module, type DynamicModule } from '@nestjs/common';
import { RequestContextStore } from '../context/request-context-store.ts';
import { LoggingConfig } from '../config/logging.config.ts';
import { TelemetryConfig } from '../config/telemetry.config.ts';
import { TelemetryOptionsReader } from '../config/telemetry-options.reader.ts';
import { DebugSampler } from '../logging/debug-sampler.ts';
import { LoggerPort } from '../logging/logger.port.ts';
import { OtlpLogSink } from '../logging/otlp-log-sink.ts';
import { LogSink } from '../logging/log-sink.ts';
import { StdoutLogSink } from '../logging/stdout-log-sink.ts';
import { StructuredLogger } from '../logging/structured-logger.ts';
import { LogLevelOverride } from '../logging/log-level-override.ts';
import { AlarmMetricsPort } from '../metrics/alarm-metrics.port.ts';
import { AlarmMetricsReader } from '../metrics/alarm-metrics-reader.ts';
import { ErrorMetrics } from '../metrics/error-metrics.ts';
import { MetricsPort } from '../metrics/metrics.port.ts';
import { HealthRegistry } from '../health/health-registry.ts';
import { Redactor } from '../redaction/redactor.ts';
import { TraceContextCodec } from '../propagation/trace-context-codec.ts';
import { TraceContextRestorer } from '../propagation/trace-context-restorer.ts';
import { TelemetryBootstrap } from '../telemetry/telemetry-bootstrap.ts';
import type { TelemetryHandle } from '../telemetry/telemetry-handle.ts';
import { Tracing } from '../tracing/tracing.ts';
import { TELEMETRY } from './observability.tokens.ts';
import { RequestContextInterceptor } from './request-context.interceptor.ts';
import { RequestContextMiddleware } from './request-context.middleware.ts';
import { TelemetryShutdownHook } from './telemetry-shutdown.hook.ts';
import { ConfigurableModuleBuilder } from '@nestjs/common';

export interface ObservabilityModuleOptions {
  /**
   * Telemetry already started with `TelemetryBootstrap.start` in `instrumentation.ts`.
   * Without a value, the module starts one with `ServiceConfig` and `TelemetryConfig`;
   * in that case automatic instrumentation arrives late.
   */
  readonly telemetry?: TelemetryHandle;
}

export const {
  ConfigurableModuleClass: ObservabilityModuleClass,
  MODULE_OPTIONS_TOKEN: OBSERVABILITY_OPTIONS,
} = new ConfigurableModuleBuilder<ObservabilityModuleOptions>()
  .setClassMethodName('forRoot')
  .build();

/**
 * Observability wiring. Provides `LoggerPort`, `LogLevelOverride`, `MetricsPort`, `AlarmMetricsPort`, `ErrorMetrics`,
 * `RequestContextStore`, `Tracing`, `Redactor`, `HealthRegistry`,
 * `TraceContextCodec`, `TraceContextRestorer`, `DebugSampler`, `TELEMETRY`,
 * `RequestContextMiddleware` and `RequestContextInterceptor`, and imports the
 * configuration sections it uses. The clock, the randomness and the id
 * generator are internal to the module.
 */
@Global()
@Module({
  imports: [
    ConfigModule.forFeature(ServiceConfig),
    ConfigModule.forFeature(LoggingConfig),
    ConfigModule.forFeature(TelemetryConfig),
  ],
  providers: [
    { provide: Redactor, useFactory: () => new Redactor() },
    {
      provide: Tracing,
      useFactory: (redactor: Redactor) => new Tracing(redactor),
      inject: [Redactor],
    },
    {
      provide: RequestContextStore,
      useFactory: (tracing: Tracing) => new RequestContextStore(tracing),
      inject: [Tracing],
    },
    {
      provide: TraceContextCodec,
      useFactory: (ids: IdGenerator, random: RandomSource) =>
        new TraceContextCodec(ids, random),
      inject: [IdGenerator, RandomSource],
    },
    {
      provide: TraceContextRestorer,
      useFactory: (tracing: Tracing) => new TraceContextRestorer(tracing),
      inject: [Tracing],
    },
    {
      provide: DebugSampler,
      useFactory: (config: AppConfig, random: RandomSource) =>
        new DebugSampler(config.get(LoggingConfig).LOG_SAMPLE_RATE, random),
      inject: [AppConfig, RandomSource],
    },
    {
      provide: TELEMETRY,
      useFactory: (options: ObservabilityModuleOptions, config: AppConfig) =>
        options.telemetry ??
        TelemetryBootstrap.startWith(
          new TelemetryOptionsReader().fromSettings(
            config.get(ServiceConfig),
            config.get(TelemetryConfig),
          ),
        ),
      inject: [OBSERVABILITY_OPTIONS, AppConfig],
    },
    {
      provide: LogSink,
      useFactory: (telemetry: TelemetryHandle) =>
        telemetry.enabled ? new OtlpLogSink() : new StdoutLogSink(),
      inject: [TELEMETRY],
    },
    {
      provide: LoggerPort,
      useFactory: (
        config: AppConfig,
        sink: LogSink,
        redactor: Redactor,
        store: RequestContextStore,
        tracing: Tracing,
        clock: Clock,
        override: LogLevelOverride,
      ) => {
        const logging = config.get(LoggingConfig);
        return new StructuredLogger({
          service: config.get(ServiceConfig).SERVICE_NAME,
          level: logging.LOG_LEVEL,
          debugContexts: logging.LOG_DEBUG_CONTEXTS,
          sink,
          redactor,
          contextStore: store,
          tracing,
          clock,
          override,
        });
      },
      inject: [
        AppConfig,
        LogSink,
        Redactor,
        RequestContextStore,
        Tracing,
        Clock,
        LogLevelOverride,
      ],
    },
    { provide: LogLevelOverride, useFactory: () => new LogLevelOverride() },
    {
      provide: MetricsPort,
      useFactory: (telemetry: TelemetryHandle) => telemetry.metrics,
      inject: [TELEMETRY],
    },
    {
      provide: AlarmMetricsPort,
      useFactory: (config: AppConfig, clock: Clock) =>
        new AlarmMetricsReader(clock).fromSettings(
          config.get(ServiceConfig).SERVICE_NAME,
          config.get(TelemetryConfig).ALARM_METRICS_ENABLED,
        ),
      inject: [AppConfig, Clock],
    },
    {
      provide: ErrorMetrics,
      useFactory: (metrics: MetricsPort) => new ErrorMetrics(metrics),
      inject: [MetricsPort],
    },
    { provide: HealthRegistry, useFactory: () => new HealthRegistry() },
    RequestContextMiddleware,
    RequestContextInterceptor,
    TelemetryShutdownHook,
  ],
  exports: [
    LoggerPort,
    LogLevelOverride,
    MetricsPort,
    AlarmMetricsPort,
    ErrorMetrics,
    RequestContextStore,
    Tracing,
    Redactor,
    HealthRegistry,
    TraceContextCodec,
    TraceContextRestorer,
    DebugSampler,
    TELEMETRY,
    RequestContextMiddleware,
    RequestContextInterceptor,
  ],
})
export class ObservabilityModule extends ObservabilityModuleClass {
  static override forRoot(
    options: ObservabilityModuleOptions = {},
  ): DynamicModule {
    return super.forRoot(options);
  }
}
