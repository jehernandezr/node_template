import { DurationMs } from '@platform/kernel';
import {
  FixedClock,
  InMemoryTransactionManager,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import {
  Currency,
  InvoiceStatus,
  type InvoiceChange,
} from '@contracts/billing';
import { TaskStatus, type TaskChange } from '@contracts/tasks';
import { TenantTestContext } from '@platform/persistence/test-utils';
import { ReportsDefaults } from '../../../../shared/constants/reports-defaults.constants.ts';
import {
  InMemoryBackfillProgress,
  InMemoryFinanceProjection,
  InMemoryTaskProjection,
  ListedTenants,
  PagedInvoiceHistory,
  PagedTaskHistory,
} from '../../__tests__/utils/index.ts';
import { BackfillProjectionsUseCase } from '../backfill-projections.use-case.ts';
import { ProjectFinanceEventsUseCase } from '../project-finance-events.use-case.ts';
import { ProjectTaskEventsUseCase } from '../project-task-events.use-case.ts';
import { RecordingLogger } from '@platform/observability/test-utils';

const CREATED_AT = new FixedClock().now();
const at = (hours: number): Date =>
  new Date(CREATED_AT.getTime() + hours * DurationMs.Hour);
const dayOf = (instant: Date): string => instant.toISOString().slice(0, 10);
const DONE_AT = at(99);
const REMOVED_AT = at(123);
const ISSUED_AT = at(28 * 24);

const ids = new SequentialIdGenerator();

const taskIds = new SequentialIdGenerator(DONE_AT);

const ACME = ids.next().toString();
const GLOBEX = ids.next().toString();
const ACTOR = {
  userId: ids.next().toString(),
  homeTenantId: ACME,
};
const INVOICE = ids.next().toString();

const task = (
  index: number,
  overrides: Partial<TaskChange> = {},
): TaskChange => ({
  id: taskIds.nth(index + 1).toString(),
  title: `Task ${index}`,
  description: '',
  status: TaskStatus.Open,
  version: 1,
  createdAt: CREATED_AT.toISOString(),
  updatedAt: CREATED_AT.toISOString(),
  createdBy: ACTOR,
  deletedAt: null,
  ...overrides,
});

const invoice = (overrides: Partial<InvoiceChange> = {}): InvoiceChange => ({
  id: INVOICE,
  number: 'FAC-000001',
  period: { start: dayOf(CREATED_AT), end: dayOf(at(27 * 24)) },
  status: InvoiceStatus.Issued,
  currency: Currency.Cop,
  total: { amountMinor: 189_000, currency: Currency.Cop },
  issuedAt: ISSUED_AT.toISOString(),
  paidAt: null,
  ...overrides,
});

class BackfillHarness {
  private readonly tenant = new TenantTestContext(new RecordingLogger());
  private readonly transactions = new InMemoryTransactionManager();
  readonly taskHistory = new PagedTaskHistory();
  readonly invoiceHistory = new PagedInvoiceHistory();
  readonly tasks = new InMemoryTaskProjection(this.tenant);
  readonly finance = new InMemoryFinanceProjection(this.tenant);
  readonly taskEvents = this.tenant.delivered(
    new ProjectTaskEventsUseCase(this.tasks, this.transactions),
  );
  readonly financeEvents = this.tenant.delivered(
    new ProjectFinanceEventsUseCase(this.finance, this.transactions),
  );
  readonly backfill = new BackfillProjectionsUseCase(
    new ListedTenants([ACME, GLOBEX]),
    this.taskHistory,
    this.invoiceHistory,
    this.tasks,
    this.finance,
    new InMemoryBackfillProgress(this.tenant),
    this.tenant.fanOut,
    this.transactions,
    new RecordingLogger(),
  );
}

describe('BackfillProjectionsUseCase', () => {
  it('copies the tasks and invoices of every tenant once and then stops asking for them', async () => {
    const harness = new BackfillHarness();
    harness.taskHistory.changes.byTenant.set(ACME, [task(1), task(2)]);
    harness.taskHistory.changes.byTenant.set(GLOBEX, [task(3)]);
    harness.invoiceHistory.changes.byTenant.set(ACME, [invoice()]);

    await harness.backfill.execute();
    const served = harness.taskHistory.changes.pagesServed;
    await harness.backfill.execute();

    expect(harness.tasks.tasksOf(ACME)).toHaveLength(2);
    expect(harness.tasks.tasksOf(GLOBEX)).toHaveLength(1);
    expect(harness.finance.invoicesOf(ACME)).toEqual([
      expect.objectContaining({ status: InvoiceStatus.Issued }),
    ]);
    expect(harness.taskHistory.changes.pagesServed).toBe(served);
  });

  it('dates a backfilled done task by its last change and keeps a deleted one out of the counts', async () => {
    const harness = new BackfillHarness();
    harness.taskHistory.changes.byTenant.set(ACME, [
      task(1, {
        status: TaskStatus.Done,
        version: 4,
        updatedAt: DONE_AT.toISOString(),
      }),
      task(2, { deletedAt: REMOVED_AT.toISOString() }),
    ]);

    await harness.backfill.execute();

    expect(harness.tasks.tasksOf(ACME)).toEqual([
      expect.objectContaining({ doneAt: DONE_AT }),
      expect.objectContaining({
        removedAt: REMOVED_AT,
      }),
    ]);
  });

  it('never takes a task or an invoice back to an older state that a live event already moved past', async () => {
    const harness = new BackfillHarness();
    await harness.taskEvents.updated({
      tenantId: ACME,
      taskId: task(1).id,
      changedFields: [],
      statusBefore: TaskStatus.Open,
      statusAfter: TaskStatus.InProgress,
      version: 2,
      actor: ACTOR,
      createdBy: ACTOR,
      updatedAt: at(49).toISOString(),
    });
    await harness.financeEvents.invoicePaid({
      tenantId: ACME,
      invoiceId: invoice().id,
      number: 'FAC-000001',
      total: invoice().total,
      paidAt: at(28 * 24 + 32).toISOString(),
    });
    harness.taskHistory.changes.byTenant.set(ACME, [task(1)]);
    harness.invoiceHistory.changes.byTenant.set(ACME, [invoice()]);

    await harness.backfill.execute();

    expect(harness.tasks.tasksOf(ACME)).toEqual([
      expect.objectContaining({
        status: TaskStatus.InProgress,
        version: 2,
        createdAt: CREATED_AT,
      }),
    ]);
    expect(harness.finance.invoicesOf(ACME)).toEqual([
      expect.objectContaining({
        status: InvoiceStatus.Paid,
        issuedAt: ISSUED_AT,
      }),
    ]);
  });

  it('backfills the other tenants when the history of one is down, and that one on a later run', async () => {
    const harness = new BackfillHarness();
    harness.taskHistory.changes.byTenant.set(ACME, [task(1)]);
    harness.taskHistory.changes.byTenant.set(GLOBEX, [task(2)]);
    harness.taskHistory.changes.down.add(ACME);

    await harness.backfill.execute();
    expect(harness.tasks.tasksOf(ACME)).toEqual([]);
    expect(harness.tasks.tasksOf(GLOBEX)).toHaveLength(1);

    harness.taskHistory.changes.down.delete(ACME);
    await harness.backfill.execute();
    expect(harness.tasks.tasksOf(ACME)).toHaveLength(1);
  });

  it('goes on where the previous run stopped when a history does not fit in one run', async () => {
    const harness = new BackfillHarness();
    const total =
      ReportsDefaults.backfillPageSize * ReportsDefaults.backfillPagesPerRun +
      3;
    harness.taskHistory.changes.byTenant.set(
      ACME,
      Array.from({ length: total }, (_, index) => task(index)),
    );

    await harness.backfill.execute();
    expect(harness.tasks.tasksOf(ACME)).toHaveLength(total - 3);

    await harness.backfill.execute();
    expect(harness.tasks.tasksOf(ACME)).toHaveLength(total);
  });
});
