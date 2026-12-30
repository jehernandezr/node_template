import { Inject, Injectable } from '@nestjs/common';
import { CacheAside } from '@platform/cache';
import { cacheAsideToken } from '@platform/cache/nest';
import { SmokeCacheNamespace } from './smoke-cache-namespace.enum.ts';
import { SmokeOrderRepository } from './smoke-order.repository.ts';
import type { SmokeOrderStatus } from './smoke-order-status.enum.ts';

/** Shape in which the cache stores an order: plain data, without classes, so it survives JSON. */
export interface SmokeOrderView {
  readonly id: string;
  readonly customer: string;
  readonly status: SmokeOrderStatus;
}

/** Cached order reads: keys go under the tenant, so invalidating one does not touch another. */
@Injectable()
export class SmokeOrderCache {
  private static readonly TTL_MS = 60_000;

  constructor(
    @Inject(cacheAsideToken(SmokeCacheNamespace.Orders))
    private readonly aside: CacheAside,
    private readonly orders: SmokeOrderRepository,
  ) {}

  /**
   * Reads an order through the tenant's versioned cache.
   * @param tenantId Tenant of the order.
   * @param orderId Order to read.
   * @returns The order view, or `null`.
   */
  async read(
    tenantId: string,
    orderId: string,
  ): Promise<SmokeOrderView | null> {
    return this.aside.getOrLoad<SmokeOrderView | null>({
      namespace: [tenantId, SmokeCacheNamespace.OrdersPart],
      params: { orderId },
      ttlMs: SmokeOrderCache.TTL_MS,
      load: async () => {
        const order = await this.orders.forTenant(tenantId).findById(orderId);
        return order === null
          ? null
          : { id: order.id, customer: order.customer, status: order.status };
      },
    });
  }

  /**
   * Invalidates the cached orders of a tenant.
   * @param tenantId Tenant to invalidate.
   */
  invalidate(tenantId: string): Promise<void> {
    return this.aside.invalidate([tenantId, SmokeCacheNamespace.OrdersPart]);
  }
}
