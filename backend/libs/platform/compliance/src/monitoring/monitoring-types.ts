import type { Money } from '@platform/kernel';
import type { MonitoringRuleId } from './monitoring-rule-id.enum.ts';
import type { TransactionChannel } from './transaction-channel.enum.ts';

/** A movement of a customer's money, as the monitor sees it. */
export interface MonitoredTransaction {
  readonly id: string;
  readonly customerRef: string;
  readonly amount: Money;
  readonly channel: TransactionChannel;
  readonly country: string;
  readonly occurredAt: Date;
}

/** A rule fired on a transaction: the compliance officer reviews it and decides whether it is reported to the UIAF. */
export interface MonitoringAlert {
  readonly rule: MonitoringRuleId;
  readonly transactionId: string;
  readonly customerRef: string;
  readonly reason: string;
  readonly relatedIds: readonly string[];
}
