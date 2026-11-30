import { trace } from '@opentelemetry/api';
import { TelemetryBootstrap } from '../../telemetry-bootstrap.js';

/**
 * Child process of the export tests: it starts the telemetry from its own environment, sends root spans to the OTLP
 * endpoint of its first argument, with random trace ids, and flushes them before it exits. A third argument replaces the export headers
 * after start, as Lambda does once it reads its secrets.
 */
class RootSpanExportProcess {
  constructor(
    private readonly endpoint: string,
    private readonly count: number,
    private readonly lateHeaders: string | undefined,
  ) {}

  /** Exports the spans and shuts the telemetry down. */
  async run(): Promise<void> {
    const telemetry = TelemetryBootstrap.start(process.env, {
      otlpEndpoint: this.endpoint,
      instrumentations: [],
    });
    if (this.lateHeaders !== undefined) {
      telemetry.useExportHeaders({
        OTEL_EXPORTER_OTLP_HEADERS: this.lateHeaders,
      });
    }
    const tracer = trace.getTracer('export');
    for (let index = 0; index < this.count; index += 1) {
      tracer.startSpan(`root-${index}`).end();
    }
    await telemetry.forceFlush();
    await telemetry.shutdown();
  }
}

void new RootSpanExportProcess(
  process.argv[2] ?? '',
  Number(process.argv[3] ?? '0'),
  process.argv[4],
).run();
