import type { JobContext } from '@platform/kernel';
import type { LoggerPort, TenantContext } from '@platform/observability';

/** How a failed item is logged: the message, and the fields of the item that identify it. */
export interface TenantItemFailure<T> {
  readonly message: string;
  readonly detailsOf?: (item: T) => Record<string, unknown>;
}

/**
 * Runs a job's per-tenant items, each with its tenant in the request context, so the repositories it calls route to
 * that tenant's shard. An item that fails is logged and reported to the run, and the rest go on.
 */
export class TenantFanOut {
  private static readonly ITEM_FAILED = 'tenant item failed';

  constructor(
    private readonly tenants: TenantContext,
    private readonly logger: LoggerPort,
  ) {}

  /**
   * Runs one piece of work in a tenant, for a single item that arrives without a request: unlike `each`, a failure
   * reaches the caller, so a message handler can be retried.
   * @param tenantId Tenant of the work.
   * @param fn Work to run.
   * @returns What `fn` returns.
   */
  inTenant<T>(tenantId: string, fn: () => Promise<T>): Promise<T> {
    return this.tenants.run({ tenantId }, fn);
  }

  /**
   * Runs `fn` for each item in the tenant `tenantOf` names, one after another. Before each item it stops if the run
   * was aborted.
   * @param items Items to run.
   * @param tenantOf Tenant of an item.
   * @param fn Work on one item.
   * @param job Run of the job: its signal stops the loop and each failed item is reported to it.
   * @param failure How a failed item is logged; by default a generic message with its tenant.
   * @returns How many items failed.
   * @throws The `reason` of `job.signal` when the run is aborted before an item.
   */
  async each<T>(
    items: Iterable<T>,
    tenantOf: (item: T) => string,
    fn: (item: T) => Promise<void>,
    job?: JobContext,
    failure?: TenantItemFailure<T>,
  ): Promise<number> {
    let failed = 0;
    for (const item of items) {
      job?.signal.throwIfAborted();
      const tenantId = tenantOf(item);
      try {
        await this.tenants.run({ tenantId }, () => fn(item));
      } catch (error) {
        failed += 1;
        this.logger.error(failure?.message ?? TenantFanOut.ITEM_FAILED, {
          tenantId,
          ...failure?.detailsOf?.(item),
          ...(job === undefined ? {} : { jobRunId: job.runId }),
          error,
        });
        job?.itemFailed?.();
      }
    }
    return failed;
  }
}
