import { Injectable } from '@nestjs/common';
import { InvoiceStatus, type Currency } from '@contracts/billing';
import {
  NotificationChannel,
  type NotificationType,
} from '@contracts/notifications';
import { IdGenerator } from '@platform/kernel';
import {
  ArrayHas,
  EntityQueries,
  RepositoryKit,
  TenantIsolatedRepository,
} from '@platform/persistence';
import {
  FinanceProjection,
  type DeliveryProjectionChange,
  type InvoiceProjectionChange,
} from '../ports/finance-projection.ts';
import type {
  DeliveryPoint,
  InvoicePoint,
} from '../domain/projection-points.ts';
import type { BucketedRange } from '../domain/report-range.ts';
import { ProjectedDeliveryEntity } from './entities/projected-delivery.entity.ts';
import { ProjectedInvoiceEntity } from './entities/projected-invoice.entity.ts';

/**
 * `FinanceProjection` over `proj_invoices` and `proj_deliveries`. The invoice stores the progress of its status
 * (`status_progress`): a change only replaces the status if it progresses further.
 */
@Injectable()
export class TypeOrmFinanceProjection
  extends TenantIsolatedRepository
  implements FinanceProjection
{
  constructor(
    kit: RepositoryKit,
    private readonly ids: IdGenerator,
  ) {
    super(kit);
  }

  async applyInvoice(change: InvoiceProjectionChange): Promise<void> {
    const tenantId = this.tenantId();
    await this.write((manager) =>
      EntityQueries.upsert(
        manager,
        ProjectedInvoiceEntity,
        {
          id: this.ids.next().toString(),
          tenantId,
          invoiceId: change.invoiceId,
          number: change.number,
          status: change.status,
          statusProgress: change.progress,
          currency: change.currency,
          totalMinor: String(change.totalMinor),
          issuedAt: change.issuedAt ?? null,
          paidAt: change.paidAt ?? null,
          failedAt: change.failedAt ?? null,
        },
        {
          conflict: ['tenantId', 'invoiceId'],
          advanced: { by: 'statusProgress', overwrite: ['status'] },
          greatest: ['statusProgress'],
          keepFirst: ['issuedAt', 'paidAt', 'failedAt'],
        },
      ),
    );
  }

  async applyDelivery(change: DeliveryProjectionChange): Promise<void> {
    const tenantId = this.tenantId();
    await this.write((manager) =>
      EntityQueries.insertIfAbsent(manager, ProjectedDeliveryEntity, {
        id: this.ids.next().toString(),
        tenantId,
        notificationId: change.notificationId,
        type: change.type,
        channels: [...change.channels],
        notifiedAt: change.createdAt,
      }),
    );
  }

  async invoices(range: BucketedRange): Promise<readonly InvoicePoint[]> {
    const tenantId = this.tenantId();
    const rows = await this.read((manager) =>
      EntityQueries.aggregate(manager, ProjectedInvoiceEntity, {
        where: { tenantId },
        during: { property: 'issuedAt', from: range.from, to: range.to },
        period: { property: 'issuedAt', granularity: range.granularity },
        groupBy: ['currency'],
        count: {
          issued: {},
          paid: { status: InvoiceStatus.Paid },
          failed: { status: InvoiceStatus.Failed },
        },
        sum: { issuedMinor: 'totalMinor' },
      }),
    );
    return rows.map((row) => ({
      period: String(row['period']),
      currency: row['currency'] as Currency,
      issued: Number(row['issued']),
      paid: Number(row['paid']),
      failed: Number(row['failed']),
      issuedMinor: Number(row['issuedMinor']),
    }));
  }

  async deliveries(range: BucketedRange): Promise<readonly DeliveryPoint[]> {
    const tenantId = this.tenantId();
    const rows = await this.read((manager) =>
      EntityQueries.aggregate(manager, ProjectedDeliveryEntity, {
        where: { tenantId },
        during: { property: 'notifiedAt', from: range.from, to: range.to },
        period: { property: 'notifiedAt', granularity: range.granularity },
        groupBy: ['type'],
        count: {
          inApp: { channels: new ArrayHas(NotificationChannel.InApp) },
          push: { channels: new ArrayHas(NotificationChannel.Push) },
          email: { channels: new ArrayHas(NotificationChannel.Email) },
        },
      }),
    );
    return rows.map((row) => ({
      period: String(row['period']),
      type: row['type'] as NotificationType,
      inApp: Number(row['inApp']),
      push: Number(row['push']),
      email: Number(row['email']),
    }));
  }
}
