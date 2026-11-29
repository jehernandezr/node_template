import { parseKeyPairsIntoRecord } from '@opentelemetry/core';

/** Reads the OTLP export headers from `OTEL_EXPORTER_OTLP_HEADERS`, with the parser the exporters use. */
export class OtlpHeadersReader {
  static readonly VARIABLE = 'OTEL_EXPORTER_OTLP_HEADERS';

  /**
   * The headers an environment sets for every OTLP export.
   * @param env Environment variables.
   * @returns Each `name=value` pair of the variable, with its value percent-decoded; empty when it is not set.
   */
  read(
    env: Readonly<Record<string, string | undefined>>,
  ): Record<string, string> {
    return parseKeyPairsIntoRecord(env[OtlpHeadersReader.VARIABLE]);
  }
}
