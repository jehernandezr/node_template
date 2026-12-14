import { DurationMs } from '@platform/kernel';
import {
  FixedClock,
  InMemoryTransactionManager,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { Currency, InvoiceStatus } from '@contracts/billing';
import {
  NotificationChannel,
  NotificationType,
} from '@contracts/notifications';
import { TenantTestContext } from '@platform/persistence/test-utils';
import { InMemoryFinanceProjection } from '../../__tests__/utils/index.ts';
import { ProjectFinanceEventsUseCase } from '../project-finance-events.use-case.ts';
import { RecordingLogger } from '@platform/observability/test-utils';

const ISSUED_AT = new FixedClock().now();
const FAILED_AT = new Date(ISSUED_AT.getTime() + DurationMs.Minute);
const PAID_AT = new Date(ISSUED_AT.getTime() + 1915 * DurationMs.Minute);

const ids = new SequentialIdGenerator();

const TENANT = ids.next().toString();
const INVOICE = ids.next().toString();
const TOTAL = { amountMinor: 189_000, currency: Currency.Cop };

class FinanceEventsHarness {
  private readonly tenant = new TenantTestContext(new RecordingLogger());
  readonly projection = new InMemoryFinanceProjection(this.tenant);
  readonly events = this.tenant.delivered(
    new ProjectFinanceEventsUseCase(
      this.projection,
      new InMemoryTransactionManager(),
    ),
  );

  issued(): Promise<void> {
    return this.events.invoiceIssued({
      tenantId: TENANT,
      invoiceId: INVOICE,
      number: 'FAC-000001',
      period: { start: '2026-11-01', end: '2026-11-30' },
      total: TOTAL,
      issuedAt: ISSUED_AT.toISOString(),
    });
  }

  failed(): Promise<void> {
    return this.events.invoiceFailed({
      tenantId: TENANT,
      invoiceId: INVOICE,
      number: 'FAC-000001',
      total: TOTAL,
      attempts: 1,
      failedAt: FAILED_AT.toISOString(),
    });
  }

  paid(): Promise<void> {
    return this.events.invoicePaid({
      tenantId: TENANT,
      invoiceId: INVOICE,
      number: 'FAC-000001',
      total: TOTAL,
      paidAt: PAID_AT.toISOString(),
    });
  }

  invoice() {
    return this.projection.invoicesOf(TENANT)[0];
  }
}

describe('ProjectFinanceEventsUseCase', () => {
  it('follows an invoice from issued through failed to paid, keeping each date', async () => {
    const harness = new FinanceEventsHarness();

    await harness.issued();
    await harness.failed();
    await harness.paid();

    expect(harness.invoice()).toMatchObject({
      status: InvoiceStatus.Paid,
      totalMinor: TOTAL.amountMinor,
      currency: Currency.Cop,
      issuedAt: ISSUED_AT,
      failedAt: FAILED_AT,
      paidAt: PAID_AT,
    });
  });

  it('never moves a paid invoice back when an older event arrives late', async () => {
    const harness = new FinanceEventsHarness();
    await harness.paid();

    await harness.failed();
    await harness.issued();

    expect(harness.invoice()).toMatchObject({
      status: InvoiceStatus.Paid,
      issuedAt: ISSUED_AT,
    });
  });

  it('projects a notification once with the channels it went out through', async () => {
    const harness = new FinanceEventsHarness();
    const created = {
      notificationId: ids.next().toString(),
      tenantId: TENANT,
      type: NotificationType.InvoiceIssued,
      channels: [NotificationChannel.InApp, NotificationChannel.Email],
      createdAt: ISSUED_AT.toISOString(),
    };

    await harness.events.notificationCreated(created);
    await harness.events.notificationCreated(created);

    expect(harness.projection.deliveryRows).toEqual([
      expect.objectContaining({
        type: NotificationType.InvoiceIssued,
        channels: [NotificationChannel.InApp, NotificationChannel.Email],
      }),
    ]);
  });
});
