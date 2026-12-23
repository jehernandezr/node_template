import { Injectable } from '@nestjs/common';
import { Clock, type JobContext } from '@platform/kernel';
import { TenantFanOut } from '@platform/persistence';
import { ArchiveMonth } from '../domain/archive-month.ts';
import { InvoiceArchive } from '../ports/invoice-archive.ts';
import { InvoiceMaintenance } from '../ports/invoice-maintenance.ts';
import { InvoiceRepository } from '../ports/invoice.repository.ts';
import { InvoiceViews } from './invoice-views.ts';

/**
 * Archives the invoices of closed months: per tenant and month, it stores them as one JSON document under the lock
 * accounting supports require, and records on each invoice the file that holds it. A batch is named after its tenant,
 * month and first invoice, so a run that crashed after storing it gets the same file back and does not store it twice.
 * A failing tenant does not stop the others: the next run picks it up.
 */
@Injectable()
export class ArchiveInvoiceMonthsUseCase {
  /** Most invoices one document holds, which keeps it under the size files accepts. */
  static readonly MAX_INVOICES = 100;

  /** Most documents one month of a tenant gets in a run; the next run goes on with the rest. */
  static readonly MAX_BATCHES = 20;

  /** Most invoices a run looks at per shard to find the months to archive. */
  static readonly MAX_SCANNED = 1000;

  constructor(
    private readonly maintenance: InvoiceMaintenance,
    private readonly invoices: InvoiceRepository,
    private readonly archive: InvoiceArchive,
    private readonly fanOut: TenantFanOut,
    private readonly clock: Clock,
  ) {}

  /**
   * Archives every closed month that still has invoices without an archive, checking the signal between them.
   * @param context Run context, with its abort signal.
   * @throws AbortError if the signal fires in the middle of the run.
   */
  async execute(context: JobContext): Promise<void> {
    const months = await this.maintenance.unarchivedMonths(
      ArchiveMonth.closedBefore(this.clock.now()),
      ArchiveInvoiceMonthsUseCase.MAX_SCANNED,
    );
    await this.fanOut.each(
      months,
      (entry) => entry.tenantId,
      async (entry) => {
        await this.archiveMonth(entry.tenantId, entry.month);
      },
      context,
      {
        message: 'invoice month not archived',
        detailsOf: (entry) => ({ month: entry.month.label }),
      },
    );
  }

  /**
   * Archives the invoices of one month of the tenant in scope, in up to `MAX_BATCHES` batches of `MAX_INVOICES`.
   * @param tenantId Tenant in scope.
   * @param month Month to archive.
   * @returns How many invoices were archived.
   */
  async archiveMonth(tenantId: string, month: ArchiveMonth): Promise<number> {
    let archived = 0;
    for (
      let round = 0;
      round < ArchiveInvoiceMonthsUseCase.MAX_BATCHES;
      round += 1
    ) {
      const batch = await this.invoices.unarchived(
        month.start,
        month.end,
        ArchiveInvoiceMonthsUseCase.MAX_INVOICES,
      );
      const states = batch.map((invoice) => invoice.snapshot());
      const first = states[0];
      if (first === undefined) {
        return archived;
      }
      const fileId = await this.archive.store({
        tenantId,
        month: month.label,
        key: `${tenantId}/${month.label}/${first.id}`,
        invoices: states.map((state) => InvoiceViews.detail(state)),
      });
      await this.invoices.markArchived(
        states.map((state) => state.id),
        fileId,
      );
      archived += states.length;
      if (states.length < ArchiveInvoiceMonthsUseCase.MAX_INVOICES) {
        return archived;
      }
    }
    return archived;
  }
}
