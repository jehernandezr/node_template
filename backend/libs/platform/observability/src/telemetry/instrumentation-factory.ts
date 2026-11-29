import type { Instrumentation } from '@opentelemetry/instrumentation';
import { AwsInstrumentation } from '@opentelemetry/instrumentation-aws-sdk';
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http';
import { NestInstrumentation } from '@opentelemetry/instrumentation-nestjs-core';
import { PgInstrumentation } from '@opentelemetry/instrumentation-pg';
import { UndiciInstrumentation } from '@opentelemetry/instrumentation-undici';
import { HttpSpanUrls } from './http-span-urls.js';
import { IovalkeyInstrumentation } from './iovalkey-instrumentation.js';
import { TelemetryInstrumentation } from './telemetry-instrumentation.enum.js';

/** Creates the automatic instrumentation of each `TelemetryInstrumentation`. */
export class InstrumentationFactory {
  constructor(private readonly urls: HttpSpanUrls = new HttpSpanUrls()) {}

  /**
   * Builds an OpenTelemetry instrumentation that keeps data out of the spans: HTTP and `fetch` spans carry no query
   * string, SQL spans no parameter values, and Valkey spans only the command name, because keys and values may carry
   * data.
   * @param kind Instrumentation to build.
   * @returns The instrumentation.
   */
  create(kind: TelemetryInstrumentation): Instrumentation {
    switch (kind) {
      case TelemetryInstrumentation.Http:
        return new HttpInstrumentation({
          startIncomingSpanHook: () => this.urls.incoming(),
          startOutgoingSpanHook: (options) => this.urls.outgoing(options),
        });
      case TelemetryInstrumentation.Fetch:
        return new UndiciInstrumentation({
          startSpanHook: (request) => this.urls.fetch(request),
        });
      case TelemetryInstrumentation.Pg:
        return new PgInstrumentation({ enhancedDatabaseReporting: false });
      case TelemetryInstrumentation.Valkey:
        return new IovalkeyInstrumentation({
          dbStatementSerializer: (command) => command,
        });
      case TelemetryInstrumentation.AwsSdk:
        return new AwsInstrumentation({
          suppressInternalInstrumentation: true,
        });
      case TelemetryInstrumentation.NestJs:
        return new NestInstrumentation();
    }
  }
}
