import { OtlpHeadersReader } from '../otlp-headers-reader.ts';

describe('OtlpHeadersReader', () => {
  const reader = new OtlpHeadersReader();

  it('reads each pair of OTEL_EXPORTER_OTLP_HEADERS with its value percent-decoded', () => {
    expect(
      reader.read({
        OTEL_EXPORTER_OTLP_HEADERS:
          'authorization=Basic%20b3BzOnRlc3Q%3D,x-org=default',
      }),
    ).toEqual({ authorization: 'Basic b3BzOnRlc3Q=', 'x-org': 'default' });
  });

  it('keeps an equals sign inside a value that is not encoded', () => {
    expect(
      reader.read({ OTEL_EXPORTER_OTLP_HEADERS: 'authorization=Basic a==' }),
    ).toEqual({ authorization: 'Basic a==' });
  });

  it('reads no header when the variable is not set', () => {
    expect(reader.read({})).toEqual({});
  });
});
