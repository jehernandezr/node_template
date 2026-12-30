import type { RequestContextStore } from './request-context-store.ts';

/** The tenant an entry opens, and the actor that acts on it when the entry knows one. */
export interface TenantContextInit {
  readonly tenantId: string;
  readonly actorId?: string;
}

/**
 * Opens the tenant of a message, an internal RPC, a saga or a job item as the ambient tenant of the request context,
 * which persistence routes by. Only the platform entries use it; a use case never opens a tenant.
 */
export class TenantContext {
  constructor(private readonly store: RequestContextStore) {}

  /**
   * Runs `fn` with the tenant, and the actor when given, in the request context. The rest of the current context,
   * such as the trace, stays.
   * @param init Tenant and actor.
   * @param fn Work to run.
   * @returns What `fn` returns.
   */
  run<T>(init: TenantContextInit, fn: () => T): T {
    return this.store.run(
      {
        ...this.store.current(),
        tenantId: init.tenantId,
        ...(init.actorId === undefined ? {} : { actorId: init.actorId }),
      },
      fn,
    );
  }
}
