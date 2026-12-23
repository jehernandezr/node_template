import type { MonitoredTransaction } from './monitoring-types.ts';
import { TransactionHistory } from './transaction-history.ts';

/** `TransactionHistory` of local runs and tests. */
export class InMemoryTransactionHistory extends TransactionHistory {
  private readonly transactions: MonitoredTransaction[] = [];

  /**
   * Keeps the transaction in memory for later windows.
   * @param transaction The transaction.
   */
  async record(transaction: MonitoredTransaction): Promise<void> {
    this.transactions.push(transaction);
  }

  /**
   * Reads the kept transactions of a customer from a moment on.
   * @param customerRef The customer.
   * @param from First moment included.
   * @returns The transactions, oldest first.
   */
  async since(
    customerRef: string,
    from: Date,
  ): Promise<readonly MonitoredTransaction[]> {
    return this.transactions
      .filter(
        (transaction) =>
          transaction.customerRef === customerRef &&
          transaction.occurredAt.getTime() >= from.getTime(),
      )
      .sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());
  }
}
