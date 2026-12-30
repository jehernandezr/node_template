import { AsyncLocalStorage } from 'node:async_hooks';
import { TraceContextCodec } from '../propagation/trace-context-codec.ts';
import { Tracing } from '../tracing/tracing.ts';

/** Who runs the operation. Used by auditing (`app.actor_id`) and logs. */
export enum ActorType {
  User = 'user',
  ServiceAccount = 'service_account',
  ApiKey = 'api_key',
  System = 'system',
  Customer = 'customer',
}

/** Data a request, message or job context is opened with. */
export interface RequestContextInit {
  /**
   * `traceId` of the operation: 32 hex or hyphenated UUIDv7. It is normalized to
   * 32 hex. If there is an active OpenTelemetry span, the span's one wins.
   */
  readonly traceId?: string;
  readonly spanId?: string;
  /** Trace id of the `traceparent` sent by an external client (its trace is not continued). */
  readonly externalTraceId?: string;
  readonly tenantId?: string;
  readonly actorId?: string;
  readonly actorType?: ActorType;
  /** End user. Matches `actorId` when `actorType` is `User`. */
  readonly userId?: string;
  /** Residency region of the tenant (JWT `rgn` claim). */
  readonly region?: string;
  /** Whether the request was included in the debug sample (`LOG_SAMPLE_RATE`). */
  readonly debugSampled?: boolean;
}

/** Current context. Trace ids are always W3C 32/16 hex. */
export interface RequestContextData {
  readonly traceId?: string;
  readonly spanId?: string;
  /** The received `traceId` was not valid and was discarded. The value is never stored. */
  readonly traceIdInvalid?: true;
  readonly externalTraceId?: string;
  readonly tenantId?: string;
  readonly actorId?: string;
  readonly actorType?: ActorType;
  readonly userId?: string;
  readonly region?: string;
  readonly debugSampled: boolean;
}

/**
 * Business context of each request, message or job: tenant, actor, region,
 * `externalTraceId` and the debug sample. It propagates across async
 * calls with a private `AsyncLocalStorage`.
 *
 * Trace ids are not duplicated: if there is an active OpenTelemetry span,
 * `current()` returns its `traceId` and `spanId`. The stored values are only
 * used when the SDK is off or there is no span (for example, in tests).
 * Without an open context it returns `undefined` even if there is a span: that way the
 * `RequestContextInterceptor` knows it must open one.
 */
export class RequestContextStore {
  private readonly storage = new AsyncLocalStorage<RequestContextData>();

  constructor(private readonly tracing: Tracing) {}

  /**
   * Opens a context. Validates and normalizes the ids only once; never throws for malformed ids.
   * @param init Ids and tenant of the context.
   * @param fn Work to run inside it.
   * @returns What `fn` returns.
   */
  run<T>(init: RequestContextInit, fn: () => T): T {
    return this.storage.run(this.normalize(init), fn);
  }

  /**
   * Reads the context of the request, message or job in course. When the active span carries a valid trace, the warning about the received trace value no longer applies and is dropped.
   * @returns The context, or `null` outside one.
   */
  current(): RequestContextData | null {
    const stored = this.storage.getStore();
    if (stored === undefined) {
      return null;
    }
    const span = this.tracing.activeIds();
    if (span === null) {
      return stored;
    }
    const withoutInvalidFlag = Object.fromEntries(
      Object.entries(stored).filter(([key]) => key !== 'traceIdInvalid'),
    ) as RequestContextData;
    return {
      ...withoutInvalidFlag,
      traceId: span.traceId,
      spanId: span.spanId,
    };
  }

  private normalize(init: RequestContextInit): RequestContextData {
    const traceId = TraceContextCodec.normalizeTraceId(init.traceId);
    const spanId = TraceContextCodec.normalizeSpanId(init.spanId);
    const externalTraceId = TraceContextCodec.normalizeTraceId(
      init.externalTraceId,
    );
    return {
      ...(traceId !== null && { traceId }),
      ...(traceId === null &&
        init.traceId !== undefined && { traceIdInvalid: true as const }),
      ...(spanId !== null && { spanId }),
      ...(externalTraceId !== null && { externalTraceId }),
      ...(init.tenantId !== undefined && { tenantId: init.tenantId }),
      ...(init.actorId !== undefined && { actorId: init.actorId }),
      ...(init.actorType !== undefined && { actorType: init.actorType }),
      ...(init.userId !== undefined && { userId: init.userId }),
      ...(init.region !== undefined && { region: init.region }),
      debugSampled: init.debugSampled === true,
    };
  }
}
