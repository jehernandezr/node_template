import { Injectable } from '@nestjs/common';
import { InvoiceStatus, type Currency } from '@contracts/billing';
import { IdGenerator, Money } from '@platform/kernel';
import { RepositoryKit, TenantIsolatedRepository } from '@platform/persistence';
import {
  Between,
  In,
  IsNull,
  LessThan,
  MoreThanOrEqual,
  And,
  type EntityManager,
} from 'typeorm';
import {
  InvoiceRepository,
  type InvoicePageRequest,
  type PaidInvoice,
} from '../ports/invoice.repository.ts';
import type { Invoice } from '../domain/invoice.ts';
import { InvoiceLineEntity } from './entities/invoice-line.entity.ts';
import { InvoiceEntity } from './entities/invoice.entity.ts';
import { InvoiceLineRows } from './invoice-line-rows.ts';
import { InvoiceMapper } from './invoice.mapper.ts';

/** `InvoiceRepository` over `invoices` and `invoice_lines` of the tenant shard. Lines do not change. */
@Injectable()
export class TypeOrmInvoiceRepository
  extends TenantIsolatedRepository
  implements InvoiceRepository
{
  constructor(
    kit: RepositoryKit,
    private readonly ids: IdGenerator,
  ) {
    super(kit);
  }

  async insert(invoice: Invoice): Promise<void> {
    await this.insertOwned(InvoiceEntity, InvoiceMapper.toRow(invoice));
    const state = invoice.snapshot();
    const tenantId = this.tenantId();
    await this.write((manager) =>
      manager.insert(
        InvoiceLineEntity,
        state.lines.map((line, position) => ({
          id: this.ids.next().toString(),
          tenantId,
          invoiceId: state.id,
          position,
          ...InvoiceLineRows.toRow(line),
        })),
      ),
    );
  }

  async find(invoiceId: string): Promise<Invoice | null> {
    const tenantId = this.tenantId();
    return this.readPrimary(async (manager) => {
      const row = await manager.findOneBy(InvoiceEntity, {
        id: invoiceId,
        tenantId,
      });
      return row === null
        ? null
        : ((await this.withLines(manager, [row]))[0] ?? null);
    });
  }

  update(invoice: Invoice): Promise<void> {
    return this.updateOwned(InvoiceEntity, InvoiceMapper.toRow(invoice));
  }

  async page(request: InvoicePageRequest): Promise<readonly Invoice[]> {
    return this.read(async (manager) => {
      const rows = await this.pageOwned(manager, InvoiceEntity, request, {
        status: request.status,
      });
      return this.withLines(manager, rows);
    });
  }

  any(status?: InvoiceStatus): Promise<boolean> {
    const tenantId = this.tenantId();
    return this.readPrimary((manager) =>
      manager.existsBy(
        InvoiceEntity,
        status === undefined ? { tenantId } : { tenantId, status },
      ),
    );
  }

  async paidBetween(
    from: Date,
    to: Date,
    limit: number,
  ): Promise<readonly PaidInvoice[]> {
    const tenantId = this.tenantId();
    const rows = await this.read((manager) =>
      manager.find(InvoiceEntity, {
        where: {
          tenantId,
          status: InvoiceStatus.Paid,
          paidAt: Between(from, to),
        },
        order: { paidAt: 'ASC', id: 'ASC' },
        take: limit,
      }),
    );
    return rows.map((row) => ({
      id: row.id,
      number: row.number,
      totalMinor: Money.minorUnitsOf(row.totalMinor),
      currency: row.currency as Currency,
      paidAt: row.paidAt ?? from,
    }));
  }

  async unarchived(
    from: Date,
    before: Date,
    limit: number,
  ): Promise<readonly Invoice[]> {
    const tenantId = this.tenantId();
    return this.readPrimary(async (manager) => {
      const rows = await manager.find(InvoiceEntity, {
        where: {
          tenantId,
          archivedFileId: IsNull(),
          issuedAt: And(MoreThanOrEqual(from), LessThan(before)),
        },
        order: { issuedAt: 'ASC', id: 'ASC' },
        take: limit,
      });
      return this.withLines(manager, rows);
    });
  }

  async markArchived(
    invoiceIds: readonly string[],
    fileId: string,
  ): Promise<void> {
    if (invoiceIds.length === 0) {
      return;
    }
    const tenantId = this.tenantId();
    await this.write((manager) =>
      manager.update(
        InvoiceEntity,
        { tenantId, id: In([...invoiceIds]), archivedFileId: IsNull() },
        { archivedFileId: fileId },
      ),
    );
  }

  private async withLines(
    manager: EntityManager,
    rows: readonly InvoiceEntity[],
  ): Promise<Invoice[]> {
    const lines =
      rows.length === 0
        ? []
        : await manager.findBy(InvoiceLineEntity, {
            invoiceId: In(rows.map((row) => row.id)),
          });
    return rows.map((row) =>
      InvoiceMapper.toDomain(
        row,
        lines.filter((line) => line.invoiceId === row.id),
      ),
    );
  }
}
