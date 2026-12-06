import * as http from 'node:http';
import type { AddressInfo } from 'node:net';
import type { InstrumentationBase } from '@opentelemetry/instrumentation';
import {
  InMemorySpanExporter,
  SimpleSpanProcessor,
  TracerProvider,
} from '@opentelemetry/sdk-trace';
import { InstrumentationFactory } from '../instrumentation-factory.ts';
import { TelemetryInstrumentation } from '../telemetry-instrumentation.enum.ts';

const QUERY = 'token=s3cr3t-value&page=2';

describe('HTTP and fetch spans', () => {
  const spans = new InMemorySpanExporter();
  const provider = new TracerProvider({
    spanProcessors: [new SimpleSpanProcessor({ exporter: spans })],
  });
  const factory = new InstrumentationFactory();
  let server: http.Server;
  let base: string;

  beforeAll(async () => {
    server = http.createServer((_request, response) => {
      response.writeHead(200);
      response.end('ok');
    });
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    await provider.shutdown();
  });

  beforeEach(() => {
    spans.reset();
  });

  function attributesText(): string {
    return JSON.stringify(
      spans.getFinishedSpans().map((span) => span.attributes),
    );
  }

  it('records the server and client spans of node:http without the query string', async () => {
    const instrumentation = factory.create(
      TelemetryInstrumentation.Http,
    ) as InstrumentationBase;
    instrumentation.setTracerProvider(provider);
    const [definition] = instrumentation.getModuleDefinitions();
    definition?.patch?.(http, process.versions.node);
    try {
      await new Promise<void>((resolve, reject) => {
        http
          .get(`${base}/v1/tasks?${QUERY}`, (response) => {
            response.resume();
            response.on('end', resolve);
          })
          .on('error', reject);
      });
      await new Promise((resolve) => setImmediate(resolve));
    } finally {
      definition?.unpatch?.(http, process.versions.node);
      instrumentation.disable();
    }

    expect(spans.getFinishedSpans()).toHaveLength(2);
    expect(attributesText()).toContain('/v1/tasks');
    expect(attributesText()).not.toContain('token=');
    expect(attributesText()).not.toContain('s3cr3t');
  });

  it('records the client span of fetch without the query string', async () => {
    const instrumentation = factory.create(TelemetryInstrumentation.Fetch);
    instrumentation.setTracerProvider(provider);
    instrumentation.enable();
    try {
      const response = await fetch(`${base}/v1/tasks?${QUERY}`);
      await response.text();
      await new Promise((resolve) => setImmediate(resolve));
    } finally {
      instrumentation.disable();
    }

    expect(spans.getFinishedSpans()).toHaveLength(1);
    expect(attributesText()).toContain('/v1/tasks');
    expect(attributesText()).not.toContain('token=');
    expect(attributesText()).not.toContain('s3cr3t');
  });
});
