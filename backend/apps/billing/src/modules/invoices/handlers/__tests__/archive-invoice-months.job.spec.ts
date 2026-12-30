import { DurationMs } from '@platform/kernel';
import {
  JobContexts,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { ArchiveMonth } from '../../domain/archive-month.ts';
import { ArchiveInvoiceMonthsUseCase } from '../../application/archive-invoice-months.use-case.ts';
import { InvoicesHarness } from '../../__tests__/utils/index.ts';

const ids = new SequentialIdGenerator();

const ISSUED = InvoicesHarness.ISSUED_AT;
const MONTH = ArchiveMonth.of(ISSUED);
const NEXT_MONTH = new Date(MONTH.end.getTime() + 20 * DurationMs.Day);
const MONTH_AFTER = new Date(
  ArchiveMonth.of(MONTH.end).end.getTime() + DurationMs.Hour,
);

const issueAt = async (
  harness: InvoicesHarness,
  count: number,
): Promise<string[]> => {
  harness.clock.set(ISSUED);
  const issued: string[] = [];
  for (let index = 0; index < count; index += 1) {
    issued.push(await harness.issue(ids.next().toString()));
  }
  return issued;
};

describe('ArchiveInvoiceMonthsJob', () => {
  it('archives the invoices of a closed month in one document, once', async () => {
    const harness = new InvoicesHarness();
    const [first, second] = await issueAt(harness, 2);
    harness.clock.set(MONTH_AFTER);

    await harness.archivingJob().run(JobContexts.live());
    await harness.archivingJob().run(JobContexts.live());

    const [document] = harness.archive.stored();
    expect(harness.archive.stored()).toHaveLength(1);
    expect(document).toMatchObject({
      tenantId: InvoicesHarness.TENANT,
      month: MONTH.label,
      key: `${InvoicesHarness.TENANT}/${MONTH.label}/${first}`,
    });
    expect(document?.invoices.map((invoice) => invoice.id)).toEqual([
      first,
      second,
    ]);
    expect(harness.invoices.archiveOf(first ?? '')).not.toBeNull();
    expect(harness.invoices.archiveOf(second ?? '')).toBe(
      harness.invoices.archiveOf(first ?? ''),
    );
  });

  it('waits until the month after the invoices has ended', async () => {
    const harness = new InvoicesHarness();
    const [invoice] = await issueAt(harness, 1);
    harness.clock.set(NEXT_MONTH);

    await harness.archivingJob().run(JobContexts.live());

    expect(harness.archive.stored()).toEqual([]);
    expect(harness.invoices.archiveOf(invoice ?? '')).toBeNull();
  });

  it('splits a month with more invoices than one document holds', async () => {
    const harness = new InvoicesHarness();
    await issueAt(harness, ArchiveInvoiceMonthsUseCase.MAX_INVOICES + 1);
    harness.clock.set(MONTH_AFTER);

    await harness.archivingJob().run(JobContexts.live());

    expect(
      harness.archive.stored().map((document) => document.invoices.length),
    ).toEqual([ArchiveInvoiceMonthsUseCase.MAX_INVOICES, 1]);
    expect(
      harness.invoices
        .all()
        .every(
          (invoice) =>
            harness.invoices.archiveOf(invoice.snapshot().id) !== null,
        ),
    ).toBe(true);
  });

  it('logs a month it could not store and leaves it for the next run', async () => {
    const harness = new InvoicesHarness();
    const [invoice] = await issueAt(harness, 1);
    harness.clock.set(MONTH_AFTER);
    harness.archive.failFromNowOn();

    await harness.archivingJob().run(JobContexts.live());

    expect(harness.invoices.archiveOf(invoice ?? '')).toBeNull();
    expect(harness.logger.entries).toEqual([
      expect.objectContaining({
        message: 'invoice month not archived',
        fields: expect.objectContaining({ month: MONTH.label }),
      }),
    ]);
  });

  it('archives every invoice of a closing tenant at once, the open month included, and then nothing', async () => {
    const harness = new InvoicesHarness();
    const [older] = await issueAt(harness, 1);
    harness.clock.set(NEXT_MONTH);
    const current = await harness.issue(ids.next().toString());

    const first = await harness
      .archiving()
      .archiveTenant(InvoicesHarness.TENANT);
    const again = await harness
      .archiving()
      .archiveTenant(InvoicesHarness.TENANT);

    expect([first, again]).toEqual([{ archived: 2 }, { archived: 0 }]);
    expect(harness.archive.stored().map((document) => document.month)).toEqual([
      MONTH.label,
      ArchiveMonth.of(NEXT_MONTH).label,
    ]);
    expect(harness.invoices.archiveOf(older ?? '')).not.toBeNull();
    expect(harness.invoices.archiveOf(current)).not.toBeNull();
  });
});
