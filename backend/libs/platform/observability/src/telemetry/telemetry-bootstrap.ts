import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http';
import { OTLPMetricExporter } from '@opentelemetry/exporter-metrics-otlp-http';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { resourceFromAttributes } from '@opentelemetry/resources';
import {
  BatchLogRecordProcessor,
  SimpleLogRecordProcessor,
  type LogRecordProcessor,
} from '@opentelemetry/sdk-logs';
import { PeriodicExportingMetricReader } from '@opentelemetry/sdk-metrics';
import { NodeSDK } from '@opentelemetry/sdk-node';
import {
  BatchSpanProcessor,
  ParentBasedSampler,
  SimpleSpanProcessor,
  TraceIdRatioBasedSampler,
  type SpanProcessor,
} from '@opentelemetry/sdk-trace';
import {
  ATTR_SERVICE_NAME,
  ATTR_SERVICE_VERSION,
} from '@opentelemetry/semantic-conventions';
import {
  SystemRandomSource,
  UuidV7IdGenerator,
  SystemClock,
} from '@platform/kernel';
import { TelemetryOptionsReader } from '../config/telemetry-options.reader.ts';
import { NoopMetrics } from '../metrics/noop-metrics.ts';
import { OtelMetrics } from '../metrics/otel-metrics.ts';
import type { MetricsPort } from '../metrics/metrics.port.ts';
import { ExternalTraceparentPropagator } from '../propagation/external-traceparent-propagator.ts';
import { TraceContextCodec } from '../propagation/trace-context-codec.ts';
import { ExternalTraceIdSpanProcessor } from './external-trace-id-span-processor.ts';
import { InstrumentationFactory } from './instrumentation-factory.ts';
import { OtlpHeadersReader } from './otlp-headers-reader.ts';
import { OtlpPath } from './otlp-path.enum.ts';
import { OtlpUrl } from './otlp-url.ts';
import { TelemetryHandle } from './telemetry-handle.ts';
import { TelemetryInstrumentation } from './telemetry-instrumentation.enum.ts';
import type { TelemetryOptions } from './telemetry-options.ts';
import { UuidV7TraceIdGenerator } from './uuid-v7-trace-id-generator.ts';

/**
 * Starts OpenTelemetry (ADR 0004, ADR 0046): traces, metrics and logs over OTLP HTTP, straight to OpenObserve in AWS
 * and to the Collector locally. It starts early, outside Nest, before importing the instrumented modules;
 * `ObservabilityModule` only shuts it down when the application closes.
 *
 * - UUIDv7 trace ids (`UuidV7TraceIdGenerator`).
 * - `ParentBased(TraceIdRatio)` head sampling with `traceSampleRatio` (`OTEL_TRACES_SAMPLER_ARG`): a trace with a
 *   sampled parent follows its parent, and a new trace is kept with that probability.
 * - Incoming `traceparent`: `ExternalTraceparentPropagator`.
 * - Automatic instrumentation of HTTP, `fetch`, `pg`, Valkey, AWS SDK and NestJS.
 */
export class TelemetryBootstrap extends TelemetryHandle {
  static readonly ATTR_DEPLOYMENT_ENVIRONMENT_NAME =
    'deployment.environment.name';

  private constructor(
    readonly enabled: boolean,
    readonly metrics: MetricsPort,
    private readonly flush: () => Promise<void>,
    private readonly stop: () => Promise<void>,
    private readonly headers = new Map<string, string>(),
  ) {
    super();
  }

  /**
   * Reads the environment (`ServiceConfig` and `TelemetryConfig`) and starts. `overrides` wins over what was read.
   * @param env Environment variables.
   * @param overrides Options a test replaces.
   * @returns The started telemetry.
   */
  static start(
    env: Readonly<Record<string, string | undefined>>,
    overrides: Partial<TelemetryOptions> = {},
  ): TelemetryBootstrap {
    return TelemetryBootstrap.startWith({
      ...new TelemetryOptionsReader().read(env),
      otlpHeaders: new OtlpHeadersReader().read(env),
      ...overrides,
    });
  }

  /**
   * Starts with already built options.
   * @param options Telemetry options.
   * @returns The started telemetry.
   */
  static startWith(options: TelemetryOptions): TelemetryBootstrap {
    if (options.disabled === true) {
      return new TelemetryBootstrap(
        false,
        new NoopMetrics(),
        () => Promise.resolve(),
        () => Promise.resolve(),
      );
    }
    const endpoint = options.otlpEndpoint;
    const headers = new Map(Object.entries(options.otlpHeaders ?? {}));
    const exporterConfig = (path: OtlpPath) => ({
      headers: () => Promise.resolve(Object.fromEntries(headers)),
      ...(endpoint === undefined ? {} : { url: OtlpUrl.of(endpoint, path) }),
    });
    const immediate = options.exportImmediately === true;

    const spanExporter =
      options.spanExporter ??
      new OTLPTraceExporter(exporterConfig(OtlpPath.Traces));
    const logExporter =
      options.logExporter ?? new OTLPLogExporter(exporterConfig(OtlpPath.Logs));
    const metricReader =
      options.metricReader ??
      new PeriodicExportingMetricReader({
        exporter: new OTLPMetricExporter(exporterConfig(OtlpPath.Metrics)),
        exportIntervalMillis: options.metricExportIntervalMs ?? 60_000,
      });

    const spanProcessor: SpanProcessor = immediate
      ? new SimpleSpanProcessor({ exporter: spanExporter })
      : new BatchSpanProcessor({ exporter: spanExporter });
    const logProcessor: LogRecordProcessor = immediate
      ? new SimpleLogRecordProcessor({ exporter: logExporter })
      : new BatchLogRecordProcessor({ exporter: logExporter });

    const codec = new TraceContextCodec(
      options.ids ??
        new UuidV7IdGenerator(new SystemClock(), new SystemRandomSource()),
      new SystemRandomSource(),
    );
    const factory = new InstrumentationFactory();
    const sdk = new NodeSDK({
      serviceName: options.serviceName,
      resource: resourceFromAttributes({
        [ATTR_SERVICE_NAME]: options.serviceName,
        ...(options.serviceVersion !== undefined && {
          [ATTR_SERVICE_VERSION]: options.serviceVersion,
        }),
        ...(options.environment !== undefined && {
          [TelemetryBootstrap.ATTR_DEPLOYMENT_ENVIRONMENT_NAME]:
            options.environment,
        }),
      }),
      idGenerator: new UuidV7TraceIdGenerator(codec),
      sampler: new ParentBasedSampler({
        root: new TraceIdRatioBasedSampler(options.traceSampleRatio ?? 1),
      }),
      textMapPropagator: new ExternalTraceparentPropagator(
        options.incomingTraceparent,
      ),
      spanProcessors: [new ExternalTraceIdSpanProcessor(), spanProcessor],
      metricReaders: [metricReader],
      logRecordProcessors: [logProcessor],
      instrumentations: (
        options.instrumentations ?? Object.values(TelemetryInstrumentation)
      ).map((kind) => factory.create(kind)),
    });
    sdk.start();

    return new TelemetryBootstrap(
      true,
      new OtelMetrics(),
      async () => {
        await Promise.all([
          spanProcessor.forceFlush(),
          logProcessor.forceFlush(),
          metricReader.forceFlush(),
        ]);
      },
      () => sdk.shutdown(),
      headers,
    );
  }

  /**
   * Exports pending spans, logs and metrics without shutting down the SDK. In Lambda it is
   * called at the end of each invocation, before the environment freezes.
   */
  override forceFlush(): Promise<void> {
    return this.flush();
  }

  /** Exports what is pending and shuts down the SDK. */
  override shutdown(): Promise<void> {
    return this.stop();
  }

  /**
   * Replaces the headers of every later OTLP export with those of `OTEL_EXPORTER_OTLP_HEADERS` in `env`.
   * @param env Environment with the secrets resolved.
   */
  override useExportHeaders(
    env: Readonly<Record<string, string | undefined>>,
  ): void {
    this.headers.clear();
    for (const [name, value] of Object.entries(
      new OtlpHeadersReader().read(env),
    )) {
      this.headers.set(name, value);
    }
  }
}
