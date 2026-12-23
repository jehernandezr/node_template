import type { Money } from '@platform/kernel';
import { MonitoringRule } from './monitoring-rule.ts';
import { MonitoringRuleId } from './monitoring-rule-id.enum.ts';
import type {
  MonitoredTransaction,
  MonitoringAlert,
} from './monitoring-types.ts';
import { TransactionChannel } from './transaction-channel.enum.ts';

class CashThresholdRule extends MonitoringRule {
  readonly windowMs = 0;

  constructor(private readonly threshold: Money) {
    super();
  }

  evaluate(transaction: MonitoredTransaction): MonitoringAlert | null {
    if (
      transaction.channel !== TransactionChannel.Cash ||
      transaction.amount.currency !== this.threshold.currency ||
      transaction.amount.compareTo(this.threshold) < 0
    ) {
      return null;
    }
    return {
      rule: MonitoringRuleId.CashThreshold,
      transactionId: transaction.id,
      customerRef: transaction.customerRef,
      reason: `cash of ${transaction.amount.amountMinor} reaches ${this.threshold.amountMinor} ${this.threshold.currency}`,
      relatedIds: [],
    };
  }
}

class CashStructuringRule extends MonitoringRule {
  constructor(
    private readonly threshold: Money,
    readonly windowMs: number,
    private readonly minCount: number,
  ) {
    super();
  }

  evaluate(
    transaction: MonitoredTransaction,
    history: readonly MonitoredTransaction[],
  ): MonitoringAlert | null {
    const below = (candidate: MonitoredTransaction): boolean =>
      candidate.channel === TransactionChannel.Cash &&
      candidate.amount.currency === this.threshold.currency &&
      candidate.amount.compareTo(this.threshold) < 0;
    if (!below(transaction)) {
      return null;
    }
    const related = history.filter(below);
    const total = related.reduce(
      (sum, candidate) => sum.add(candidate.amount),
      transaction.amount,
    );
    if (
      related.length + 1 < this.minCount ||
      total.compareTo(this.threshold) < 0
    ) {
      return null;
    }
    return {
      rule: MonitoringRuleId.CashStructuring,
      transactionId: transaction.id,
      customerRef: transaction.customerRef,
      reason: `${related.length + 1} cash movements under ${this.threshold.amountMinor} add up to ${total.amountMinor} ${total.currency}`,
      relatedIds: related.map((candidate) => candidate.id),
    };
  }
}

class HighRiskCountryRule extends MonitoringRule {
  readonly windowMs = 0;

  constructor(private readonly countries: ReadonlySet<string>) {
    super();
  }

  evaluate(transaction: MonitoredTransaction): MonitoringAlert | null {
    if (!this.countries.has(transaction.country)) {
      return null;
    }
    return {
      rule: MonitoringRuleId.HighRiskCountry,
      transactionId: transaction.id,
      customerRef: transaction.customerRef,
      reason: `${transaction.country} is a high-risk jurisdiction`,
      relatedIds: [],
    };
  }
}

class VelocityRule extends MonitoringRule {
  constructor(
    private readonly maxCount: number,
    readonly windowMs: number,
  ) {
    super();
  }

  evaluate(
    transaction: MonitoredTransaction,
    history: readonly MonitoredTransaction[],
  ): MonitoringAlert | null {
    if (history.length + 1 <= this.maxCount) {
      return null;
    }
    return {
      rule: MonitoringRuleId.Velocity,
      transactionId: transaction.id,
      customerRef: transaction.customerRef,
      reason: `${history.length + 1} movements in ${this.windowMs} ms, over ${this.maxCount}`,
      relatedIds: history.map((candidate) => candidate.id),
    };
  }
}

/**
 * The usual SARLAFT monitoring rules. The thresholds and lists are the service's, from its regulator: in Colombia the
 * UIAF asks for every cash movement from COP 10,000,000 and for the cash of a month that adds up to COP 50,000,000,
 * and the FATF publishes the high-risk jurisdictions.
 */
export class MonitoringRules {
  /**
   * Fires on one cash movement at or over a threshold.
   * @param threshold The amount that is reported; other currencies are ignored.
   * @returns The rule.
   */
  static cashThreshold(threshold: Money): MonitoringRule {
    return new CashThresholdRule(threshold);
  }

  /**
   * Fires when cash movements each under the threshold add up to it inside a window, the usual way of avoiding the
   * single-movement report.
   * @param threshold The amount the movements add up to.
   * @param windowMs How far back the movements count.
   * @param minCount How many movements, this one included, it takes at least.
   * @returns The rule.
   */
  static cashStructuring(
    threshold: Money,
    windowMs: number,
    minCount: number,
  ): MonitoringRule {
    return new CashStructuringRule(threshold, windowMs, minCount);
  }

  /**
   * Fires on a movement in or from a high-risk country.
   * @param countries ISO 3166-1 alpha-2 codes.
   * @returns The rule.
   */
  static highRiskCountry(countries: readonly string[]): MonitoringRule {
    return new HighRiskCountryRule(new Set(countries));
  }

  /**
   * Fires when a customer moves money more often than usual.
   * @param maxCount Movements allowed inside the window, this one included.
   * @param windowMs The window.
   * @returns The rule.
   */
  static velocity(maxCount: number, windowMs: number): MonitoringRule {
    return new VelocityRule(maxCount, windowMs);
  }
}
