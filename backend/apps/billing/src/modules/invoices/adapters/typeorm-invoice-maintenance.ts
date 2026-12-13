import { Injectable } from '@nestjs/common';
import { InvoiceStatus } from '@contracts/billing';
import {
  AcrossShards,
  TenantMaintenanceSession,
  TenantWriteFence,
} from '@platform/persistence';
import { In, LessThanOrEqual } from 'typeorm';
import {
  InvoiceMaintenance,
  type TenantInvoice,
} from '../ports/invoice-maintenance.ts';
import { InvoiceEntity } from './entities/invoice.entity.ts';

/**
 * `invoices` queries across all shards, in cross-tenant maintenance transactions, excluding tenants that
 * have already moved to another shard.
 */
@Injectable()
export class TypeOrmInvoiceMaintenance extends InvoiceMaintenance {
  constructor(
    private readonly shards: AcrossShards,
    private readonly maintenance: TenantMaintenanceSession,
  ) {
    super();
  }

  /**
   * Finds in each shard the `Issued` or `Failed` invoices with an overdue `next_collection_at`, excluding fenced tenants.
   * @param now Reference instant.
   * @returns The invoices of all shards, ordered by id within each one.
   */
  override async dueForCollection(
    now: Date,
  ): Promise<readonly TenantInvoice[]> {
    const outcome = await this.shards.run((connection) =>
      this.maintenance.run(connection.dataSource.manager, (manager) =>
        manager.find(InvoiceEntity, {
          select: { id: true, tenantId: true },
          where: {
            status: In([InvoiceStatus.Issued, InvoiceStatus.Failed]),
            nextCollectionAt: LessThanOrEqual(now),
            tenantId: TenantWriteFence.unfencedTenant(),
          },
          order: { id: 'ASC' },
        }),
      ),
    );
    return outcome.results.flatMap((result) =>
      result.value.map((row) => ({
        tenantId: row.tenantId,
        invoiceId: row.id,
      })),
    );
  }
}
