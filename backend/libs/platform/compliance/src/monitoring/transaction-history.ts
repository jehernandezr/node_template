import type { MonitoredTransaction } from './monitoring-types.ts';

/** Port to the recent transactions of each customer, which the rules over a window read. */
export abstract class TransactionHistory {
  /**
   * Records a transaction the monitor checked.
   * @param transaction The transaction.
   */
  abstract record(transaction: MonitoredTransaction): Promise<void>;

  /**
   * Reads the transactions of a customer from a moment on.
   * @param customerRef The customer.
   * @param from First moment included.
   * @returns The transactions, oldest first.
   */
  abstract since(
    customerRef: string,
    from: Date,
  ): Promise<readonly MonitoredTransaction[]>;
}
