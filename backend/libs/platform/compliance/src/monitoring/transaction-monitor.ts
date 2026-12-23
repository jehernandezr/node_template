import { MonitoringRule } from './monitoring-rule.ts';
import type {
  MonitoredTransaction,
  MonitoringAlert,
} from './monitoring-types.ts';
import { TransactionHistory } from './transaction-history.ts';

/**
 * Runs the monitoring rules on each transaction of a customer and records it for the rules over a window. The alerts go
 * to the compliance officer's queue; whether one becomes a suspicious operation report is a person's decision.
 */
export class TransactionMonitor {
  private readonly windowMs: number;

  /**
   * @param history The customers' recent transactions.
   * @param rules The rules to run, in the order of the alerts.
   */
  constructor(
    private readonly history: TransactionHistory,
    private readonly rules: readonly MonitoringRule[],
  ) {
    this.windowMs = Math.max(0, ...rules.map((rule) => rule.windowMs));
  }

  /**
   * Checks a transaction against every rule and then records it.
   * @param transaction The transaction, once it happened.
   * @returns The alerts it fires, one per rule at most.
   */
  async check(
    transaction: MonitoredTransaction,
  ): Promise<readonly MonitoringAlert[]> {
    const at = transaction.occurredAt.getTime();
    const earlier =
      this.windowMs === 0
        ? []
        : (
            await this.history.since(
              transaction.customerRef,
              new Date(at - this.windowMs),
            )
          ).filter(
            (candidate) =>
              candidate.id !== transaction.id &&
              candidate.occurredAt.getTime() <= at,
          );
    const alerts: MonitoringAlert[] = [];
    for (const rule of this.rules) {
      const inside = earlier.filter(
        (candidate) => candidate.occurredAt.getTime() >= at - rule.windowMs,
      );
      const alert = rule.evaluate(
        transaction,
        rule.windowMs === 0 ? [] : inside,
      );
      if (alert !== null) {
        alerts.push(alert);
      }
    }
    await this.history.record(transaction);
    return alerts;
  }
}
