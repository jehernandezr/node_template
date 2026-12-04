import { Money } from '@platform/kernel';
import { InvoiceLineKind, UsageMetric } from '@contracts/billing';
import type { InvoiceLineState } from '../../domain/invoice.js';
import { InvoiceLineEntity } from './entities/invoice-line.entity.js';
import { LegacyInvoiceLineKind } from './legacy-invoice-line-kind.enum.js';

/** Columns of an `invoice_lines` row that hold the line itself. */
export type InvoiceLineColumns = Pick<
  InvoiceLineEntity,
  'kind' | 'description' | 'planName' | 'metric' | 'quantity' | 'amountMinor'
>;

/**
 * Rows of `invoice_lines` and invoice lines, in both directions. A row keeps the text the release before the line
 * parameters reads, and a row that release wrote, with a `fixed_fee` kind or a usage line without its metric, is read
 * from the shape of its text. Pure utility.
 */
export class InvoiceLineRows {
  private static readonly PLAN_TEXT = /^\S+ (.*), \S+ \S+ \S+$/;
  private static readonly USAGE_TEXT = /^\S+ \S+ (\S+): (\d+) /;
  private static readonly METRICS: ReadonlySet<string> = new Set(
    Object.values(UsageMetric),
  );

  /**
   * The columns of a line.
   * @param line Domain line.
   * @returns Its kind, parameters, amount and the text the release before reads.
   */
  static toRow(line: InvoiceLineState): InvoiceLineColumns {
    return {
      kind: line.kind,
      description: InvoiceLineRows.textOf(line),
      planName: line.planName ?? null,
      metric: line.metric ?? null,
      quantity: line.quantity === undefined ? null : String(line.quantity),
      amountMinor: String(line.amountMinor),
    };
  }

  /**
   * The line of a row, whichever release wrote it.
   * @param row Stored line.
   * @returns The domain line.
   */
  static toDomain(row: InvoiceLineEntity): InvoiceLineState {
    const amountMinor = Money.minorUnitsOf(row.amountMinor);
    if (row.kind === LegacyInvoiceLineKind.FixedFee) {
      const planName = InvoiceLineRows.PLAN_TEXT.exec(row.description)?.[1];
      return planName === undefined
        ? { kind: InvoiceLineKind.PlanChange, amountMinor }
        : { kind: InvoiceLineKind.Plan, planName, amountMinor };
    }
    if (row.kind === InvoiceLineKind.Usage && row.metric === null) {
      const [, metric, quantity] =
        InvoiceLineRows.USAGE_TEXT.exec(row.description) ?? [];
      return {
        kind: InvoiceLineKind.Usage,
        ...(metric !== undefined && InvoiceLineRows.METRICS.has(metric)
          ? { metric: metric as UsageMetric }
          : {}),
        ...(quantity === undefined ? {} : { quantity: Number(quantity) }),
        amountMinor,
      };
    }
    return {
      kind: row.kind as InvoiceLineKind,
      ...(row.planName === null ? {} : { planName: row.planName }),
      ...(row.metric === null ? {} : { metric: row.metric as UsageMetric }),
      ...(row.quantity === null ? {} : { quantity: Number(row.quantity) }),
      amountMinor,
    };
  }

  private static textOf(line: InvoiceLineState): string {
    switch (line.kind) {
      case InvoiceLineKind.Plan:
        return `Plan ${line.planName ?? ''}`;
      case InvoiceLineKind.PlanChange:
        return 'Plan change adjustment';
      case InvoiceLineKind.Usage:
        return `Usage of ${line.metric ?? ''}: ${line.quantity ?? 0} units`;
    }
  }
}
