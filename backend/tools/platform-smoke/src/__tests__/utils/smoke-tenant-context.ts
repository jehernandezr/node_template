import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { ActorType, type RequestContextStore } from '@platform/observability';

/**
 * Opens a tenant's request context in the app's `RequestContextStore`, as the
 * HTTP middleware or a message consumer would.
 */
export class SmokeTenantContext {
  private static readonly TRACE_ID = new SequentialIdGenerator()
    .next()
    .toString();

  constructor(private readonly store: RequestContextStore) {}

  /** Runs `fn` as a request of the given tenant, with the trace and actor the context requires. */
  runAs<T>(tenantId: string, fn: () => Promise<T>): Promise<T> {
    return this.store.run(
      {
        tenantId,
        actorId: 'smoke-actor',
        actorType: ActorType.User,
        traceId: SmokeTenantContext.TRACE_ID,
        spanId: '00f067aa0ba902b7',
        debugSampled: false,
      },
      fn,
    );
  }
}
