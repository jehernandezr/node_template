import { Injectable } from '@nestjs/common';
import {
  JobScheduleKind,
  ScheduledJob,
  type JobContext,
  type JobSchedule,
} from '@platform/kernel';
import { BillingJob } from '../../../shared/enums/billing-job.enum.ts';
import { ArchiveInvoiceMonthsUseCase } from '../application/archive-invoice-months.use-case.ts';

/**
 * Archives the invoices of closed months once a day at a fixed minute in UTC; a run with nothing to archive only
 * reads. Once its deadline passes it releases the lock and the next run goes on where it stopped.
 */
@Injectable()
export class ArchiveInvoiceMonthsJob extends ScheduledJob {
  readonly name = BillingJob.ArchiveInvoiceMonths;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Cron,
    expression: '47 3 * * *',
  };
  override readonly exclusive = true;
  override readonly timeoutMs = 15 * 60_000;

  constructor(private readonly archiving: ArchiveInvoiceMonthsUseCase) {
    super();
  }

  /**
   * Archives the closed months that still have invoices without an archive.
   * @param context Run context, with its abort signal.
   * @throws AbortError if the signal fires in the middle of the run.
   */
  override async run(context: JobContext): Promise<void> {
    await this.archiving.execute(context);
  }
}
