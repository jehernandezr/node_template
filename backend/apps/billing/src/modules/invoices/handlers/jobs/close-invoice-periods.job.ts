import { Injectable } from '@nestjs/common';
import {
  JobScheduleKind,
  ScheduledJob,
  type JobContext,
  type JobSchedule,
} from '@platform/kernel';
import { BillingJob } from '../../../../shared/enums/billing-job.enum.js';
import { CloseInvoicePeriodsUseCase } from '../../application/use-cases/close-invoice-periods.use-case.js';

/**
 * Runs the closing of expired periods and the collection of due invoices at a fixed minute of every hour in UTC,
 * rather than periodically from startup: with frequent deployments a one-day interval would never elapse. Once its
 * deadline passes it releases the lock and another replica can start.
 */
@Injectable()
export class CloseInvoicePeriodsJob extends ScheduledJob {
  readonly name = BillingJob.CloseInvoicePeriods;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Cron,
    expression: '5 * * * *',
  };
  override readonly exclusive = true;
  override readonly timeoutMs = 15 * 60_000;

  constructor(private readonly closing: CloseInvoicePeriodsUseCase) {
    super();
  }

  /**
   * Closes expired periods and charges the due invoices.
   * @param context Run context, with its abort signal.
   * @throws AbortError if the signal fires in the middle of the run.
   */
  override async run(context: JobContext): Promise<void> {
    await this.closing.execute(context);
  }
}
