import {
  type LoggerPort,
  Redactor,
  RequestContextStore,
  TenantContext,
  Tracing,
} from '@platform/observability';
import { TenantFanOut } from '../../tenant-fan-out.ts';

/**
 * The request context a test opens tenants in, as the entries do, with the `TenantFanOut` of jobs over it. Fakes of
 * tenant repositories read `tenantId()` the way the repository bases route.
 */
export class TenantTestContext {
  readonly context = new RequestContextStore(new Tracing(new Redactor()));
  readonly tenants = new TenantContext(this.context);
  readonly fanOut: TenantFanOut;

  /**
   * @param logger Logger the fan-out reports failed items to.
   */
  constructor(logger: LoggerPort) {
    this.fanOut = new TenantFanOut(this.tenants, logger);
  }

  /**
   * Runs work with a tenant in the request context.
   * @param tenantId Tenant of the work.
   * @param fn Work to run.
   * @returns What `fn` returns.
   */
  run<T>(tenantId: string, fn: () => T): T {
    return this.tenants.run({ tenantId }, fn);
  }

  /**
   * Wraps a handler so each of its methods runs in the tenant its first argument names in `tenantId`, as the delivery
   * context opens the tenant of the envelope. A call whose argument names no tenant runs as it is.
   * @param handler Handler to wrap.
   * @returns The same handler, entered through the tenant of each payload.
   */
  delivered<T extends object>(handler: T): T {
    return new Proxy(handler, {
      get: (target, key, receiver): unknown => {
        const member: unknown = Reflect.get(target, key, receiver);
        if (typeof member !== 'function') return member;
        return (...args: unknown[]): unknown => {
          const tenantId = TenantTestContext.tenantOf(args[0]);
          const call = (): unknown => Reflect.apply(member, target, args);
          return tenantId === undefined ? call() : this.run(tenantId, call);
        };
      },
    });
  }

  /**
   * The tenant of the current request context.
   * @returns The tenant id.
   * @throws Error when no tenant is open, as a repository would refuse the call.
   */
  tenantId(): string {
    const tenantId = this.context.current()?.tenantId;
    if (tenantId === undefined) {
      throw new Error('a tenant in the request context is required');
    }
    return tenantId;
  }

  private static tenantOf(payload: unknown): string | undefined {
    if (typeof payload !== 'object' || payload === null) return undefined;
    const tenantId: unknown = Reflect.get(payload, 'tenantId');
    return typeof tenantId === 'string' ? tenantId : undefined;
  }
}
