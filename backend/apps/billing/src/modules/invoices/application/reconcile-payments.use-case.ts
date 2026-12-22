import { Injectable } from '@nestjs/common';
import {
  BillingLimits,
  type ReconcilePaymentsInput,
  type ReconcilePaymentsResult,
  type SettlementLine,
} from '@contracts/billing';
import { Clock, Decimal, Money } from '@platform/kernel';
import {
  MatchKind,
  MovementSide,
  ReconciliationExceptions,
  Reconciler,
  type MatchRule,
  type Movement,
} from '@platform/reconciliation';
import {
  InvoiceRepository,
  type PaidInvoice,
} from '../ports/invoice.repository.ts';

/**
 * Reconciles the provider settlement report of a window against the invoices the tenant paid in it. A line pairs
 * first with the invoice whose number it carries as reference, within a few days; a line that lost its reference
 * pairs by exact amount on about the same day. What stays unmatched on either side is recorded as an exception of the
 * run, named after the tenant, so calling it again with a later report closes the exceptions it now explains.
 */
@Injectable()
export class ReconcilePaymentsUseCase {
  /** Days a settlement may come after the payment of its invoice. */
  static readonly SETTLEMENT_DAYS = 3;

  private static readonly RULES: readonly MatchRule[] = [
    {
      ruleId: 'invoice-number',
      kind: MatchKind.OneToOne,
      many: MovementSide.Internal,
      amountTolerance: Decimal.zero(),
      dateWindowDays: ReconcilePaymentsUseCase.SETTLEMENT_DAYS,
      sameReference: true,
      sameCounterparty: false,
    },
    {
      ruleId: 'amount-and-day',
      kind: MatchKind.OneToOne,
      many: MovementSide.Internal,
      amountTolerance: Decimal.zero(),
      dateWindowDays: 1,
      sameReference: false,
      sameCounterparty: false,
    },
  ];

  private readonly reconciler = new Reconciler(ReconcilePaymentsUseCase.RULES);

  constructor(
    private readonly invoices: InvoiceRepository,
    private readonly exceptions: ReconciliationExceptions,
    private readonly clock: Clock,
  ) {}

  /**
   * Matches the report with the paid invoices and records what stays unmatched.
   * @param input Tenant, run name, window and settlement lines.
   * @returns How many movements matched and stayed unmatched, and the exceptions opened and closed.
   */
  async execute(
    input: ReconcilePaymentsInput,
  ): Promise<ReconcilePaymentsResult> {
    const paid = await this.invoices.paidBetween(
      new Date(input.from),
      new Date(input.to),
      BillingLimits.maxReconciledInvoices,
    );
    const result = this.reconciler.reconcile(
      paid.map((invoice) => ReconcilePaymentsUseCase.invoiceMovement(invoice)),
      input.lines.map((line) => ReconcilePaymentsUseCase.lineMovement(line)),
    );
    const changes = await this.exceptions.record(
      `${input.tenantId}/${input.run}`,
      result,
      this.clock.now(),
    );
    return {
      matched: result.matches.length,
      unmatchedInvoices: result.unmatchedInternal.length,
      unmatchedLines: result.unmatchedExternal.length,
      opened: changes.opened,
      closed: changes.closed,
    };
  }

  private static invoiceMovement(invoice: PaidInvoice): Movement {
    return {
      movementId: invoice.id,
      amount: Decimal.fromMoney(Money.of(invoice.totalMinor, invoice.currency)),
      currency: invoice.currency,
      date: invoice.paidAt,
      reference: invoice.number,
      counterparty: null,
    };
  }

  private static lineMovement(line: SettlementLine): Movement {
    return {
      movementId: line.lineId,
      amount: Decimal.fromMoney(
        Money.of(line.amount.amountMinor, line.amount.currency),
      ),
      currency: line.amount.currency,
      date: new Date(line.settledAt),
      reference: line.reference,
      counterparty: null,
    };
  }
}
