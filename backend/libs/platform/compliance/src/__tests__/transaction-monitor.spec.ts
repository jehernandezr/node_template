import { DurationMs, Money } from '@platform/kernel';
import { FixedClock } from '@platform/kernel/test-utils';
import { InMemoryTransactionHistory } from '../monitoring/in-memory-transaction-history.ts';
import { MonitoringRuleId } from '../monitoring/monitoring-rule-id.enum.ts';
import { MonitoringRules } from '../monitoring/monitoring-rules.ts';
import type { MonitoredTransaction } from '../monitoring/monitoring-types.ts';
import { TransactionChannel } from '../monitoring/transaction-channel.enum.ts';
import { TransactionMonitor } from '../monitoring/transaction-monitor.ts';

const cop = (pesos: number) => Money.of(pesos * 100, 'COP');
const SINGLE = cop(10_000_000);
const MONTH = 30 * DurationMs.Day;

const setup = () => {
  const clock = new FixedClock();
  let sequence = 0;
  const monitor = new TransactionMonitor(new InMemoryTransactionHistory(), [
    MonitoringRules.cashThreshold(SINGLE),
    MonitoringRules.cashStructuring(SINGLE, MONTH, 3),
    MonitoringRules.highRiskCountry(['KP', 'IR']),
    MonitoringRules.velocity(5, DurationMs.Hour),
  ]);
  const move = (
    amount: Money,
    overrides: Partial<MonitoredTransaction> = {},
  ): MonitoredTransaction => {
    sequence += 1;
    return {
      id: `tx-${sequence}`,
      customerRef: 'customer-1',
      amount,
      channel: TransactionChannel.Cash,
      country: 'CO',
      occurredAt: clock.now(),
      ...overrides,
    };
  };
  return { clock, monitor, move };
};

describe('TransactionMonitor', () => {
  it('lets an ordinary movement through', async () => {
    const { monitor, move } = setup();

    await expect(monitor.check(move(cop(200_000)))).resolves.toEqual([]);
  });

  it('flags cash at the reporting threshold but not a transfer of the same amount', async () => {
    const { monitor, move } = setup();

    const cash = await monitor.check(move(SINGLE));
    const transfer = await monitor.check(
      move(SINGLE, { channel: TransactionChannel.Transfer }),
    );

    expect(cash.map((alert) => alert.rule)).toEqual([
      MonitoringRuleId.CashThreshold,
    ]);
    expect(transfer).toEqual([]);
  });

  it('flags cash split under the threshold inside the window, and forgets what fell out of it', async () => {
    const { clock, monitor, move } = setup();
    await monitor.check(move(cop(4_000_000)));
    clock.advance(MONTH + DurationMs.Day);
    await monitor.check(move(cop(4_000_000)));
    clock.advance(DurationMs.Day);
    await expect(monitor.check(move(cop(4_000_000)))).resolves.toEqual([]);
    clock.advance(DurationMs.Day);

    const alerts = await monitor.check(move(cop(3_000_000)));

    expect(alerts).toEqual([
      {
        rule: MonitoringRuleId.CashStructuring,
        transactionId: 'tx-4',
        customerRef: 'customer-1',
        reason: expect.stringContaining('3 cash movements'),
        relatedIds: ['tx-2', 'tx-3'],
      },
    ]);
  });

  it('flags a high-risk country and too many movements in the window', async () => {
    const { monitor, move } = setup();
    for (let index = 0; index < 5; index += 1) {
      await monitor.check(
        move(cop(10_000), { channel: TransactionChannel.Card }),
      );
    }

    const alerts = await monitor.check(
      move(cop(10_000), { channel: TransactionChannel.Card, country: 'KP' }),
    );

    expect(alerts.map((alert) => alert.rule)).toEqual([
      MonitoringRuleId.HighRiskCountry,
      MonitoringRuleId.Velocity,
    ]);
    expect(alerts[1]?.relatedIds).toHaveLength(5);
  });

  it('keeps the history of each customer apart and ignores another currency', async () => {
    const { monitor, move } = setup();
    await monitor.check(move(cop(6_000_000)));
    await monitor.check(move(cop(6_000_000), { customerRef: 'customer-2' }));

    await expect(
      monitor.check(move(Money.of(6_000_000_00, 'USD'))),
    ).resolves.toEqual([]);
    await expect(
      monitor.check(move(cop(1_000_000), { customerRef: 'customer-2' })),
    ).resolves.toEqual([]);
  });
});
