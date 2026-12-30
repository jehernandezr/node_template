import { Money } from '@platform/kernel';
import { InvoiceLineKind, UsageMetric } from '@contracts/billing';
import type { InvoiceLineState } from '../domain/invoice.ts';
import { InvoiceLineEntity } from './entities/invoice-line.entity.ts';

/** Line kinds the release before the line parameters writes. */
export enum LegacyInvoiceLineKind {
  /** A plan charge or a plan change adjustment, told apart by its text. */
  FixedFee = 'fixed_fee',
}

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
    const columns = {
      kind: line.kind,
      description: InvoiceLineRows.textOf(line),
      planName: null,
      metric: null,
      quantity: null,
      amountMinor: String(line.amountMinor),
    };
    switch (line.kind) {
      case InvoiceLineKind.Plan:
        return { ...columns, planName: line.planName };
      case InvoiceLineKind.PlanChange:
        return columns;
      case InvoiceLineKind.Usage:
        return {
          ...columns,
          metric: line.metric,
          quantity: String(line.quantity),
        };
    }
  }

  /**
   * The line of a row, whichever release wrote it.
   * @param row Stored line.
   * @returns The domain line.
   */
  static toDomain(row: InvoiceLineEntity): InvoiceLineState {
    const amountMinor = Money.minorUnitsOf(row.amountMinor);
    switch (row.kind) {
      case LegacyInvoiceLineKind.FixedFee: {
        const planName = InvoiceLineRows.PLAN_TEXT.exec(row.description)?.[1];
        return planName === undefined
          ? { kind: InvoiceLineKind.PlanChange, amountMinor }
          : { kind: InvoiceLineKind.Plan, planName, amountMinor };
      }
      case InvoiceLineKind.Plan:
        if (row.planName === null) {
          throw new Error(`Plan invoice line ${row.id} names no plan`);
        }
        return {
          kind: InvoiceLineKind.Plan,
          planName: row.planName,
          amountMinor,
        };
      case InvoiceLineKind.PlanChange:
        return { kind: InvoiceLineKind.PlanChange, amountMinor };
      case InvoiceLineKind.Usage:
        return {
          kind: InvoiceLineKind.Usage,
          ...InvoiceLineRows.usageOf(row),
          amountMinor,
        };
      default:
        throw new Error(
          `Invoice line ${row.id} has the unknown kind ${row.kind}`,
        );
    }
  }

  private static usageOf(row: InvoiceLineEntity): {
    metric: UsageMetric;
    quantity: number;
  } {
    if (row.metric !== null && row.quantity !== null) {
      return {
        metric: row.metric as UsageMetric,
        quantity: Number(row.quantity),
      };
    }
    const [, metric, quantity] =
      InvoiceLineRows.USAGE_TEXT.exec(row.description) ?? [];
    if (
      metric === undefined ||
      quantity === undefined ||
      !InvoiceLineRows.METRICS.has(metric)
    ) {
      throw new Error(`Usage invoice line ${row.id} names no metric`);
    }
    return { metric: metric as UsageMetric, quantity: Number(quantity) };
  }

  private static textOf(line: InvoiceLineState): string {
    switch (line.kind) {
      case InvoiceLineKind.Plan:
        return `Plan ${line.planName}`;
      case InvoiceLineKind.PlanChange:
        return 'Plan change adjustment';
      case InvoiceLineKind.Usage:
        return `Usage of ${line.metric}: ${line.quantity} units`;
    }
  }
}
