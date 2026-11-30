import { RootSpanExport } from './utils/root-span-export.js';
import { OtlpReceiver } from './utils/otlp-receiver.js';

const ROOT_SPANS = 200;
const CHILD_TIMEOUT_MS = 60_000;

describe('TelemetryBootstrap export to an OTLP receiver', () => {
  const receiver = new OtlpReceiver();
  let exporter: RootSpanExport;

  beforeAll(async () => {
    await receiver.start();
    exporter = new RootSpanExport(receiver.endpoint);
  });

  afterAll(() => receiver.stop());

  beforeEach(() => {
    receiver.reset();
  });

  async function exportRootSpans(
    env: Readonly<Record<string, string>>,
    lateHeaders?: string,
  ): Promise<string[]> {
    const end = await exporter.run(env, ROOT_SPANS, lateHeaders);
    expect(end).toEqual({ code: 0, stderr: '' });
    return receiver.spanNames();
  }

  it(
    'receives every root span with OTEL_TRACES_SAMPLER_ARG=1',
    async () => {
      expect(
        await exportRootSpans({ OTEL_TRACES_SAMPLER_ARG: '1' }),
      ).toHaveLength(ROOT_SPANS);
    },
    CHILD_TIMEOUT_MS,
  );

  it(
    'receives no root span with OTEL_TRACES_SAMPLER_ARG=0',
    async () => {
      expect(await exportRootSpans({ OTEL_TRACES_SAMPLER_ARG: '0' })).toEqual(
        [],
      );
    },
    CHILD_TIMEOUT_MS,
  );

  it(
    'receives only part of the root spans with a ratio between 0 and 1',
    async () => {
      const names = await exportRootSpans({ OTEL_TRACES_SAMPLER_ARG: '0.5' });

      expect(names.length).toBeGreaterThan(0);
      expect(names.length).toBeLessThan(ROOT_SPANS);
    },
    CHILD_TIMEOUT_MS,
  );

  it(
    'sends the headers of OTEL_EXPORTER_OTLP_HEADERS with every export',
    async () => {
      await exportRootSpans({
        OTEL_EXPORTER_OTLP_HEADERS: 'authorization=Basic%20b3BzOnRlc3Q%3D',
      });

      expect(receiver.requests.length).toBeGreaterThan(0);
      expect(
        receiver.requests.map((request) => request.headers.authorization),
      ).toEqual(receiver.requests.map(() => 'Basic b3BzOnRlc3Q='));
    },
    CHILD_TIMEOUT_MS,
  );

  it(
    'sends the headers that useExportHeaders sets after start',
    async () => {
      await exportRootSpans(
        { OTEL_TRACES_SAMPLER_ARG: '1' },
        'authorization=Basic%20bGF0ZXI6dGVzdA%3D%3D',
      );

      expect(receiver.requests.length).toBeGreaterThan(0);
      expect(
        receiver.requests.map((request) => request.headers.authorization),
      ).toEqual(receiver.requests.map(() => 'Basic bGF0ZXI6dGVzdA=='));
    },
    CHILD_TIMEOUT_MS,
  );
});
