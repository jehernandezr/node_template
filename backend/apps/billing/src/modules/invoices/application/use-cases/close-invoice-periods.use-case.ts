import { Injectable } from '@nestjs/common';
import { Clock, type JobContext } from '@platform/kernel';
import { LoggerPort } from '@platform/observability';
import {
  BillingPeriod,
  SubscriptionsFacade,
} from '../../../subscriptions/index.js';
import { InvoiceMaintenance } from '../../domain/ports/invoice-maintenance.js';
import { CollectInvoiceUseCase } from './collect-invoice.use-case.js';
import { IssueInvoiceUseCase } from './issue-invoice.use-case.js';

/**
 * Closes expired periods (an ending trial is activated without an invoice) and then charges every invoice that is due
 * for collection: newly issued ones, the ones a previous run did not reach and the retries of rejected ones. Closing
 * and charging are idempotent, so repeating it within the day does not invoice twice. The charge happens outside the
 * invoice transaction because it is an external call. Between invoices it honors the run signal. A failing tenant does
 * not stop the others: the next run picks it up.
 */
@Injectable()
export class CloseInvoicePeriodsUseCase {
  constructor(
    private readonly subscriptions: SubscriptionsFacade,
    private readonly issue: IssueInvoiceUseCase,
    private readonly invoices: InvoiceMaintenance,
    private readonly collect: CollectInvoiceUseCase,
    private readonly clock: Clock,
    private readonly logger: LoggerPort,
  ) {}

  /**
   * Closes expired periods and charges the due invoices, checking the signal between tenants.
   * @param context Run context, with its abort signal.
   * @throws AbortError if the signal fires in the middle of the run.
   */
  async execute(context: JobContext): Promise<void> {
    await this.closeDuePeriods(context);
    await this.collectDueInvoices(context);
  }

  private async closeDuePeriods(context: JobContext): Promise<void> {
    const today = BillingPeriod.dateOf(this.clock.now());
    for (const tenantId of await this.subscriptions.dueForClosing(today)) {
      context.signal.throwIfAborted();
      try {
        await this.issue.execute(tenantId, today);
      } catch (error) {
        this.logger.error('invoice period not closed', { tenantId, error });
        context.itemFailed?.();
      }
    }
  }

  private async collectDueInvoices(context: JobContext): Promise<void> {
    const due = await this.invoices.dueForCollection(this.clock.now());
    for (const { tenantId, invoiceId } of due) {
      context.signal.throwIfAborted();
      try {
        await this.collect.execute(tenantId, invoiceId);
      } catch (error) {
        this.logger.error('invoice not collected', {
          tenantId,
          invoiceId,
          error,
        });
        context.itemFailed?.();
      }
    }
  }
}
