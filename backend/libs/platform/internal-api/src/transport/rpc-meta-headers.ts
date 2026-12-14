import { InternalHeader } from './internal-header.enum.ts';
import type { RpcMeta } from './rpc-meta.ts';

/** Writes an `RpcMeta` as the `InternalHeader` headers that `RpcMetaReader` reads back on the server. */
export class RpcMetaHeaders {
  /**
   * Returns `x-idempotency-key`, `x-call-deadline` and, only when `meta` has them, `traceparent`, `x-tenant-id` and
   * `x-actor-id`. The signal and the caller service do not travel.
   * @param meta Call metadata.
   * @returns The headers.
   */
  static of(meta: RpcMeta): Record<string, string> {
    return {
      [InternalHeader.IdempotencyKey]: meta.idempotencyKey,
      [InternalHeader.Deadline]: String(meta.deadline),
      ...(meta.traceparent !== undefined && {
        [InternalHeader.Traceparent]: meta.traceparent,
      }),
      ...(meta.tenantId !== undefined && {
        [InternalHeader.TenantId]: meta.tenantId,
      }),
      ...(meta.actorId !== undefined && {
        [InternalHeader.ActorId]: meta.actorId,
      }),
    };
  }
}
