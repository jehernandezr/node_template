import { Currency } from '@contracts/billing';
import { DurationMs } from '@platform/kernel';
import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import {
  InMemoryReconciliationExceptions,
  MovementSide,
} from '@platform/reconciliation';
import { InvoicesHarness } from '../../__tests__/utils/index.ts';
import { ReconcilePaymentsUseCase } from '../reconcile-payments.use-case.ts';

const ids = new SequentialIdGenerator();

const TENANT = InvoicesHarness.TENANT;
const FIRST = ids.next().toString();
const SECOND = ids.next().toString();
const THIRD = ids.next().toString();

describe('ReconcilePaymentsUseCase', () => {
  const setup = async () => {
    const harness = new InvoicesHarness();
    await harness.subscribe();
    for (const [id, total] of [
      [FIRST, 189_000],
      [SECOND, 59_000],
      [THIRD, 75_000],
    ] as const) {
      await harness.issue(id, total);
      await harness.settle().paid(TENANT, id, harness.clock.now());
    }
    const exceptions = new InMemoryReconciliationExceptions(
      new SequentialIdGenerator(),
    );
    const useCase = new ReconcilePaymentsUseCase(
      harness.invoices,
      exceptions,
      harness.clock,
    );
    const now = harness.clock.now();
    const day = (days: number) =>
      new Date(now.getTime() + days * DurationMs.Day).toISOString();
    const window = { from: day(-1), to: day(1) };
    const number = (id: string) => harness.invoices.stateOf(id)?.number ?? '';
    return { harness, exceptions, useCase, day, window, number };
  };

  it('pairs lines by invoice number, then by amount and day, and keeps the rest as exceptions of the tenant run', async () => {
    const { exceptions, useCase, day, window, number } = await setup();

    const result = await useCase.execute({
      tenantId: TENANT,
      run: 'gateway-2026-12',
      ...window,
      lines: [
        {
          lineId: 'line-1',
          amount: { amountMinor: 189_000, currency: Currency.Cop },
          settledAt: day(2),
          reference: number(FIRST),
        },
        {
          lineId: 'line-2',
          amount: { amountMinor: 59_000, currency: Currency.Cop },
          settledAt: day(0),
          reference: null,
        },
        {
          lineId: 'line-3',
          amount: { amountMinor: 12_000, currency: Currency.Cop },
          settledAt: day(0),
          reference: null,
        },
      ],
    });

    expect(result).toEqual({
      matched: 2,
      unmatchedInvoices: 1,
      unmatchedLines: 1,
      opened: 2,
      closed: 0,
    });
    const open = await exceptions.open(10);
    expect(
      open.map((exception) => [
        exception.run,
        exception.side,
        exception.movement.movementId,
      ]),
    ).toEqual([
      [`${TENANT}/gateway-2026-12`, MovementSide.Internal, THIRD],
      [`${TENANT}/gateway-2026-12`, MovementSide.External, 'line-3'],
    ]);
  });

  it('closes the exception of an invoice when the run is reconciled again with its late line', async () => {
    const { exceptions, useCase, day, window, number } = await setup();
    const line = (id: string, invoiceId: string, total: number) => ({
      lineId: id,
      amount: { amountMinor: total, currency: Currency.Cop },
      settledAt: day(1),
      reference: number(invoiceId),
    });
    const early = [
      line('line-1', FIRST, 189_000),
      line('line-2', SECOND, 59_000),
    ];
    await useCase.execute({
      tenantId: TENANT,
      run: 'gateway-2026-12',
      ...window,
      lines: early,
    });

    const again = await useCase.execute({
      tenantId: TENANT,
      run: 'gateway-2026-12',
      ...window,
      lines: [...early, line('line-3', THIRD, 75_000)],
    });

    expect(again).toMatchObject({ matched: 3, opened: 0, closed: 1 });
    expect(await exceptions.open(10)).toEqual([]);
  });

  it('leaves out the invoices paid outside the window', async () => {
    const { useCase, day } = await setup();

    expect(
      await useCase.execute({
        tenantId: TENANT,
        run: 'gateway-2026-11',
        from: day(-30),
        to: day(-2),
        lines: [],
      }),
    ).toEqual({
      matched: 0,
      unmatchedInvoices: 0,
      unmatchedLines: 0,
      opened: 0,
      closed: 0,
    });
  });
});
