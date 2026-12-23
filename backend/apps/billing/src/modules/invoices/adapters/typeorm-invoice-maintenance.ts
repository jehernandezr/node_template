import { Injectable } from '@nestjs/common';
import { InvoiceStatus } from '@contracts/billing';
import {
  AcrossShards,
  TenantMaintenanceSession,
  TenantWriteFence,
} from '@platform/persistence';
import { In, IsNull, LessThan, LessThanOrEqual } from 'typeorm';
import { ArchiveMonth } from '../domain/archive-month.ts';
import {
  InvoiceMaintenance,
  type TenantArchiveMonth,
  type TenantInvoice,
} from '../ports/invoice-maintenance.ts';
import { InvoiceEntity } from './entities/invoice.entity.ts';

/**
 * `invoices` queries across all shards, in cross-tenant maintenance transactions, excluding tenants that
 * have already moved to another shard.
 */
@Injectable()
export class TypeOrmInvoiceMaintenance extends InvoiceMaintenance {
  constructor(private readonly maintenance: TenantMaintenanceSession) {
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
    const outcome = await this.maintenance.everyShard((manager) =>
      manager.find(InvoiceEntity, {
        select: { id: true, tenantId: true },
        where: {
          status: In([InvoiceStatus.Issued, InvoiceStatus.Failed]),
          nextCollectionAt: LessThanOrEqual(now),
          tenantId: TenantWriteFence.unfencedTenant(),
        },
        order: { id: 'ASC' },
      }),
    );
    return AcrossShards.rows(outcome).map((row) => ({
      tenantId: row.tenantId,
      invoiceId: row.id,
    }));
  }

  /**
   * Finds in each shard the oldest invoices issued before `before` without an archive, excluding fenced tenants, and
   * keeps one entry per tenant and month.
   * @param before Instant the invoices were issued before.
   * @param limit Most invoices to read per shard.
   * @returns The tenant months of all shards, oldest first within each one.
   */
  override async unarchivedMonths(
    before: Date,
    limit: number,
  ): Promise<readonly TenantArchiveMonth[]> {
    const outcome = await this.maintenance.everyShard((manager) =>
      manager.find(InvoiceEntity, {
        select: { id: true, tenantId: true, issuedAt: true },
        where: {
          archivedFileId: IsNull(),
          issuedAt: LessThan(before),
          tenantId: TenantWriteFence.unfencedTenant(),
        },
        order: { issuedAt: 'ASC', id: 'ASC' },
        take: limit,
      }),
    );
    const months = new Map<string, TenantArchiveMonth>();
    for (const row of AcrossShards.rows(outcome)) {
      const month = ArchiveMonth.of(row.issuedAt);
      months.set(`${row.tenantId}/${month.label}`, {
        tenantId: row.tenantId,
        month,
      });
    }
    return [...months.values()];
  }
}
