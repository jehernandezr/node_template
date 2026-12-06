import { Injectable } from '@nestjs/common';
import { TransactionManager } from '@platform/kernel';
import { SmokeOrderCache } from './smoke-order-cache.ts';
import { SmokeOrderRepository } from './smoke-order.repository.ts';
import type { SmokeOrderStatus } from './smoke-order-status.enum.ts';

/**
 * Changes the status of an order. The cache entry is invalidated only after the commit: a reader that
 * arrives earlier sees the previous value, never one the transaction could roll back.
 */
@Injectable()
export class ChangeSmokeOrderStatus {
  constructor(
    private readonly transactions: TransactionManager,
    private readonly orders: SmokeOrderRepository,
    private readonly cache: SmokeOrderCache,
  ) {}

  /**
   * Changes the status of an order and invalidates its cache.
   * @param input Tenant, order and status.
   */
  async execute(input: {
    readonly tenantId: string;
    readonly orderId: string;
    readonly status: SmokeOrderStatus;
  }): Promise<void> {
    await this.transactions.runInTransaction(async () => {
      const current = await this.orders
        .forTenant(input.tenantId)
        .findById(input.orderId);
      if (current === null) {
        return;
      }
      await this.orders
        .forTenant(input.tenantId)
        .save(current.withStatus(input.status));
      this.transactions.afterCommit(() =>
        this.cache.invalidate(input.tenantId),
      );
    });
  }
}
