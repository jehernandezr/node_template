import type {
  MonitoredTransaction,
  MonitoringAlert,
} from './monitoring-types.ts';

/** A transaction monitoring rule. `MonitoringRules` builds the usual ones; a service may add its own. */
export abstract class MonitoringRule {
  /** How far back, in milliseconds, the rule reads the customer's history; 0 when it looks at the transaction only. */
  abstract readonly windowMs: number;

  /**
   * Checks a transaction.
   * @param transaction The transaction being checked.
   * @param history The customer's earlier transactions inside the window, oldest first, without this one.
   * @returns The alert, or null when the rule does not fire.
   */
  abstract evaluate(
    transaction: MonitoredTransaction,
    history: readonly MonitoredTransaction[],
  ): MonitoringAlert | null;
}
