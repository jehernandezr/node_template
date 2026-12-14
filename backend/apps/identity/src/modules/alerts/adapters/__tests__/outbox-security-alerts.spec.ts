import { IdentityEvent, SecurityAlertType } from '@contracts/identity';
import {
  FixedClock,
  InMemoryTransactionManager,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { RecordingMessageBus } from '@platform/messaging/test-utils';
import { OutboxSecurityAlerts } from '../outbox-security-alerts.ts';

const ids = new SequentialIdGenerator();

const USER = {
  userId: ids.next().toString(),
  homeTenantId: ids.next().toString(),
};

describe('OutboxSecurityAlerts', () => {
  it('publishes the alert under the home tenant of the user, which is where consumers place it', async () => {
    const transactions = new InMemoryTransactionManager();
    const bus = new RecordingMessageBus(transactions);
    const alerts = new OutboxSecurityAlerts(
      bus,
      transactions,
      new SequentialIdGenerator(),
      new FixedClock(),
    );

    await alerts.raise({ type: SecurityAlertType.NewDeviceSignIn, user: USER });

    expect(bus.messages).toEqual([
      expect.objectContaining({
        type: IdentityEvent.SecurityAlertRaised,
        tenantId: USER.homeTenantId,
        data: expect.objectContaining({
          userId: USER.userId,
          type: SecurityAlertType.NewDeviceSignIn,
        }),
      }),
    ]);
  });
});
