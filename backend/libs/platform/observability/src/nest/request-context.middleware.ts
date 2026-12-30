import { Injectable, type NestMiddleware } from '@nestjs/common';
import { RequestContextStore } from '../context/request-context-store.ts';
import { DebugSampler } from '../logging/debug-sampler.ts';
import { TraceContextCodec } from '../propagation/trace-context-codec.ts';

/** The minimum the middleware reads from an HTTP request, without depending on Express or Fastify. */
export interface RequestContextHttpRequest {
  readonly headers: Readonly<NodeJS.Dict<string | string[]>>;
}

/** The minimum the middleware writes to the response. */
export interface RequestContextHttpResponse {
  setHeader(name: string, value: string): unknown;
}

/**
 * Opens the `RequestContext` of each HTTP request: its own UUIDv7 `traceId` (or the
 * active span's one), `externalTraceId` if the client sent a valid `traceparent`,
 * the debug sample, and returns the `traceId` in the `x-trace-id` header.
 */
@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  /** Response header with the platform `traceId`. */
  static readonly TRACE_ID_HEADER = 'x-trace-id';

  constructor(
    private readonly store: RequestContextStore,
    private readonly codec: TraceContextCodec,
    private readonly sampler: DebugSampler,
  ) {}

  use(
    request: RequestContextHttpRequest,
    response: RequestContextHttpResponse,
    next: () => void,
  ): void {
    const raw = request.headers[TraceContextCodec.TRACEPARENT_HEADER];
    const header = Array.isArray(raw) ? raw[0] : raw;
    const external = TraceContextCodec.parseTraceparent(header);
    this.store.run(
      {
        traceId: this.codec.newTraceId(),
        ...(external !== null && { externalTraceId: external.traceId }),
        debugSampled: this.sampler.shouldSample(),
      },
      () => {
        response.setHeader(
          RequestContextMiddleware.TRACE_ID_HEADER,
          this.store.current()?.traceId ?? '',
        );
        next();
      },
    );
  }
}
