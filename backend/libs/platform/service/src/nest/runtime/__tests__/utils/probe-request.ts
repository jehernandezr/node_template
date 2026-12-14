import { ActorType, type RequestContextInit } from '@platform/observability';
import { ShardedTestDatabase } from '@platform/persistence/test-utils';

/** Context of a request from the given tenant, with the same shape the persistence harness builds. */
export class ProbeRequest {
  static contextFor(tenantId: string): RequestContextInit {
    return {
      tenantId,
      actorId: 'runtime-probe',
      actorType: ActorType.System,
      traceId: ShardedTestDatabase.TRACE_ID,
      spanId: '00f067aa0ba902b7',
      debugSampled: false,
    };
  }
}
