import { ClientPlatform, type PushTarget } from '@contracts/identity';
import {
  WakeDeviceRpc,
  type WakeDeviceInput,
  type WakeDeviceResult,
} from '@contracts/notifications';
import type { UserRef } from '@contracts/platform';
import { RpcHandler, type HandlerResult } from '@platform/internal-api';
import { InProcessInternalApi } from '@platform/internal-api/test-utils';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { RecordingLogger } from '@platform/observability/test-utils';
import { RpcOutcome } from '@platform/primitives';
import { NotificationsPushNotifier } from '../notifications-push-notifier.ts';

const BROKEN_TOKEN = 'token-broken';

/** Fake notifications: stores each wake it receives and fails the broken token. */
class RecordingWakeDeviceHandler extends RpcHandler<typeof WakeDeviceRpc> {
  readonly received: WakeDeviceInput[] = [];

  override async handle(
    input: WakeDeviceInput,
  ): Promise<HandlerResult<WakeDeviceResult>> {
    if (input.target.pushToken === BROKEN_TOKEN) {
      throw new Error('provider unavailable');
    }
    this.received.push(input);
    return { outcome: RpcOutcome.success({ sent: true }) };
  }
}

const setup = () => {
  const ids = new SequentialIdGenerator();
  const api = new InProcessInternalApi({
    clock: new FixedClock(),
    ids,
    calls: [WakeDeviceRpc],
  });
  const notifications = new RecordingWakeDeviceHandler();
  api.router.register(WakeDeviceRpc, notifications);
  const logger = new RecordingLogger();
  const user: UserRef = {
    userId: ids.next().toString(),
    homeTenantId: ids.next().toString(),
  };
  const target = (pushToken: string): PushTarget => ({
    deviceId: ids.next().toString(),
    platform: ClientPlatform.Ios,
    pushToken,
  });
  return {
    notifications,
    logger,
    user,
    target,
    notifier: new NotificationsPushNotifier(api.client, ids, logger),
  };
};

describe('NotificationsPushNotifier', () => {
  it('asks notifications to wake the device of the user', async () => {
    const { notifier, notifications, user, target } = setup();
    const device = target('token-ios');

    await notifier.wake(user, device);

    expect(notifications.received).toEqual([{ user, target: device }]);
  });

  it('logs a wake notifications does not confirm without failing the sign-in', async () => {
    const { notifier, logger, user, target } = setup();

    await expect(
      notifier.wake(user, target(BROKEN_TOKEN)),
    ).resolves.toBeUndefined();

    expect(logger.entries).toEqual([
      expect.objectContaining({ message: 'device wake push failed' }),
    ]);
  });
});
