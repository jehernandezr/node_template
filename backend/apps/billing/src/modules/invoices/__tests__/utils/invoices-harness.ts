import {
  Currency,
  InvoiceLineKind,
  SubscriptionStatus,
} from '@contracts/billing';
import { InMemoryLedger } from '@platform/ledger';
import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { TenantTestContext } from '@platform/persistence/test-utils';
import {
  RecordingAlarmMetrics,
  RecordingLogger,
} from '@platform/observability/test-utils';
import { CatalogPlans } from '../../../../__tests__/utils/catalog-plans.ts';
import { PaymentsHarness } from '../../../../__tests__/utils/payments-harness.ts';
import { SubscriptionsHarness } from '../../../../__tests__/utils/subscriptions-harness.ts';
import type { PaymentsFacade, PaymentStatus } from '../../../payments/index.ts';
import { ArchiveInvoiceMonthsJob } from '../../handlers/archive-invoice-months.job.ts';
import { ArchiveInvoiceMonthsUseCase } from '../../application/archive-invoice-months.use-case.ts';
import { CloseInvoicePeriodsJob } from '../../handlers/close-invoice-periods.job.ts';
import { CloseInvoicePeriodsUseCase } from '../../application/close-invoice-periods.use-case.ts';
import { CollectInvoiceUseCase } from '../../application/collect-invoice.use-case.ts';
import { InvoiceBooks } from '../../application/invoice-books.ts';
import { IssueInvoiceUseCase } from '../../application/issue-invoice.use-case.ts';
import { RecordPaymentNoticeUseCase } from '../../application/record-payment-notice.use-case.ts';
import { SettleInvoiceUseCase } from '../../application/settle-invoice.use-case.ts';
import { Invoice } from '../../domain/invoice.ts';
import { InMemoryInvoices } from './in-memory-invoices.ts';
import { RecordingInvoiceArchive } from './recording-invoice-archive.ts';
import { ScriptedPayments } from './scripted-payments.ts';
import { SequentialInvoiceNumbering } from './sequential-invoice-numbering.ts';
import { TenantInvoiceMaintenance } from './tenant-invoice-maintenance.ts';

/**
 * The invoice use cases of one tenant over in-memory repositories, with the real subscriptions module behind them, so
 * a test reads the standing the invoices leave the subscription in.
 */
export class InvoicesHarness {
  static readonly TENANT = SubscriptionsHarness.TENANT;
  static readonly FIRST_PERIOD_START = SubscriptionsHarness.period(0).start;
  /** Five minutes into the second period, when the closing job issues the invoice of the first one. */
  static readonly ISSUED_AT = new Date(
    Date.parse(SubscriptionsHarness.period(1).start) + 5 * 60_000,
  );

  readonly subscriptionsModule = new SubscriptionsHarness();
  readonly clock = this.subscriptionsModule.clock;
  readonly transactions = this.subscriptionsModule.transactions;
  readonly bus = this.subscriptionsModule.bus;
  readonly usage = this.subscriptionsModule.usage;
  readonly subscriptions = this.subscriptionsModule.facade();
  readonly invoices = new InMemoryInvoices();
  readonly numbering = new SequentialInvoiceNumbering();
  readonly payments: ScriptedPayments;
  readonly paymentsModule = new PaymentsHarness(this.clock);
  readonly attempts = this.paymentsModule.attempts;
  readonly logger = new RecordingLogger();
  readonly alarms = new RecordingAlarmMetrics();
  private readonly ids = new SequentialIdGenerator();
  readonly archive = new RecordingInvoiceArchive(this.ids);
  readonly ledger = new InMemoryLedger();
  readonly books = new InvoiceBooks(this.ledger, this.ids);

  constructor(statuses: PaymentStatus[] = []) {
    this.payments = new ScriptedPayments(statuses);
    this.clock.set(InvoicesHarness.ISSUED_AT);
  }

  /** Stores an active subscription to the basic plan whose first period started on `FIRST_PERIOD_START`. */
  async subscribe(): Promise<void> {
    await this.subscriptionsModule.seedActive(
      CatalogPlans.BASIC,
      InvoicesHarness.FIRST_PERIOD_START,
    );
  }

  /** The status the subscription was left in, or `undefined` without one. */
  standing(): SubscriptionStatus | undefined {
    return this.subscriptionsModule.subscriptions.current()?.snapshot().status;
  }

  /** Stores an issued invoice of `totalMinor`, due for collection now, and returns its id. */
  async issue(id: string, totalMinor = 189_000): Promise<string> {
    await this.invoices.insert(
      Invoice.issue({
        id,
        number: `FAC-${id.slice(-6)}`,
        periodStart: '2026-11-01',
        periodEnd: '2026-11-30',
        currency: Currency.Cop,
        lines: [
          {
            kind: InvoiceLineKind.Plan,
            planName: 'Basic',
            amountMinor: totalMinor,
          },
        ],
        now: this.clock.now(),
      }),
    );
    return id;
  }

  /** The use case that closes the period of the subscription and issues its invoice. */
  issueInvoice(): IssueInvoiceUseCase {
    return new IssueInvoiceUseCase(
      this.invoices,
      this.numbering,
      this.subscriptions,
      this.usage,
      this.bus,
      this.books,
      this.transactions,
      this.ids,
      this.clock,
      this.subscriptionsModule.settings,
    );
  }

  /** The use case that records payments and rejections. */
  settle(): SettleInvoiceUseCase {
    return new SettleInvoiceUseCase(
      this.invoices,
      this.subscriptions,
      this.bus,
      this.books,
      this.transactions,
    );
  }

  /** The use case that charges a due invoice with `payments`, the scripted ones unless another is given. */
  collect(payments: PaymentsFacade = this.payments): CollectInvoiceUseCase {
    return new CollectInvoiceUseCase(
      this.invoices,
      payments,
      this.settle(),
      this.clock,
      this.logger,
    );
  }

  /** The hourly job that closes the periods and charges the due invoices with `payments`, the scripted ones by default. */
  closingJob(payments: PaymentsFacade = this.payments): CloseInvoicePeriodsJob {
    return new CloseInvoicePeriodsJob(
      new CloseInvoicePeriodsUseCase(
        this.subscriptions,
        this.issueInvoice(),
        new TenantInvoiceMaintenance(InvoicesHarness.TENANT, this.invoices),
        this.collect(payments),
        new TenantTestContext(this.logger).fanOut,
        this.clock,
      ),
    );
  }

  /** The use case that archives the invoices of closed months, or every invoice of a closing tenant. */
  archiving(): ArchiveInvoiceMonthsUseCase {
    return new ArchiveInvoiceMonthsUseCase(
      new TenantInvoiceMaintenance(InvoicesHarness.TENANT, this.invoices),
      this.invoices,
      this.archive,
      new TenantTestContext(this.logger).fanOut,
      this.clock,
    );
  }

  /** The daily job that archives the invoices of closed months. */
  archivingJob(): ArchiveInvoiceMonthsJob {
    return new ArchiveInvoiceMonthsJob(this.archiving());
  }

  /** The use case that applies the provider's webhook, over the real payments module and its attempts. */
  notices(): RecordPaymentNoticeUseCase {
    return new RecordPaymentNoticeUseCase(
      this.paymentsModule.facade(),
      this.settle(),
      this.transactions,
      this.alarms,
      this.logger,
    );
  }
}
