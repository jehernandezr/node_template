import { InvoiceLineKind, UsageMetric } from '@contracts/billing';
import type { InvoiceLineState } from '../../../domain/invoice.js';
import { InvoiceLineEntity } from '../entities/invoice-line.entity.js';
import { InvoiceLineRows } from '../invoice-line-rows.js';
import { LegacyInvoiceLineKind } from '../legacy-invoice-line-kind.enum.js';

const rowOf = (columns: Partial<InvoiceLineEntity>): InvoiceLineEntity =>
  Object.assign(new InvoiceLineEntity(), {
    planName: null,
    metric: null,
    quantity: null,
    amountMinor: '100',
    ...columns,
  });

describe('InvoiceLineRows', () => {
  it('writes the text the release before reads next to the parameters of each line', () => {
    const lines: InvoiceLineState[] = [
      { kind: InvoiceLineKind.Plan, planName: 'Pro', amountMinor: 100 },
      { kind: InvoiceLineKind.PlanChange, amountMinor: -40 },
      {
        kind: InvoiceLineKind.Usage,
        metric: UsageMetric.ApiCalls,
        quantity: 1_500,
        amountMinor: 300,
      },
    ];

    expect(lines.map((line) => InvoiceLineRows.toRow(line))).toEqual([
      {
        kind: InvoiceLineKind.Plan,
        description: 'Plan Pro',
        planName: 'Pro',
        metric: null,
        quantity: null,
        amountMinor: '100',
      },
      {
        kind: InvoiceLineKind.PlanChange,
        description: 'Plan change adjustment',
        planName: null,
        metric: null,
        quantity: null,
        amountMinor: '-40',
      },
      {
        kind: InvoiceLineKind.Usage,
        description: 'Usage of api_calls: 1500 units',
        planName: null,
        metric: UsageMetric.ApiCalls,
        quantity: '1500',
        amountMinor: '300',
      },
    ]);
  });

  it('reads the lines the release before wrote from the shape of their text', () => {
    expect(
      [
        rowOf({
          kind: LegacyInvoiceLineKind.FixedFee,
          description: 'Plan Team Pro, 2026-11-01 to 2026-11-30',
        }),
        rowOf({
          kind: LegacyInvoiceLineKind.FixedFee,
          description: 'Plan change adjustment',
        }),
        rowOf({
          kind: InvoiceLineKind.Usage,
          description: 'Usage of api_calls: 1500 units',
        }),
      ].map((row) => InvoiceLineRows.toDomain(row)),
    ).toEqual([
      { kind: InvoiceLineKind.Plan, planName: 'Team Pro', amountMinor: 100 },
      { kind: InvoiceLineKind.PlanChange, amountMinor: 100 },
      {
        kind: InvoiceLineKind.Usage,
        metric: UsageMetric.ApiCalls,
        quantity: 1_500,
        amountMinor: 100,
      },
    ]);
  });

  it('refuses a row that lacks the parameters of its kind', () => {
    expect(() =>
      InvoiceLineRows.toDomain(
        rowOf({ kind: InvoiceLineKind.Plan, description: 'Plan' }),
      ),
    ).toThrow('names no plan');
    expect(() =>
      InvoiceLineRows.toDomain(
        rowOf({ kind: InvoiceLineKind.Usage, description: 'Usage' }),
      ),
    ).toThrow('names no metric');
  });
});
