import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { ClientPlatform, type PushTarget } from '@contracts/identity';
import type { UserRef } from '@contracts/platform';
import { PushOutcome } from '../domain/push-outcome.enum.ts';
import { PushTargetDirectory } from '../ports/push-target-directory.ts';
import { InMemoryPushSender } from '../adapters/in-memory-push-sender.ts';
import { NonePushSender } from '../adapters/none-push-sender.ts';
import { DeliverPushUseCase } from '../application/deliver-push.use-case.ts';

const ids = new SequentialIdGenerator();

const ANA: UserRef = {
  userId: ids.next().toString(),
  homeTenantId: ids.next().toString(),
};

class FixedTargets extends PushTargetDirectory {
  constructor(private readonly targets: readonly PushTarget[]) {
    super();
  }

  override async targetsOf(): Promise<readonly PushTarget[]> {
    return this.targets;
  }
}

const message = {
  notificationId: ids.next().toString(),
  title: 'Factura emitida',
  body: 'Se emitió la factura F-0042.',
};

const targets: PushTarget[] = [
  {
    deviceId: ids.next().toString(),
    platform: ClientPlatform.Ios,
    pushToken: 'device-ios',
  },
  {
    deviceId: ids.next().toString(),
    platform: ClientPlatform.Android,
    pushToken: 'device-android',
  },
];

describe('DeliverPushUseCase', () => {
  it('sends the message to every registered device of the user', async () => {
    const sender = new InMemoryPushSender();

    const outcome = await new DeliverPushUseCase(
      new FixedTargets(targets),
      sender,
    ).deliver(ANA, message);

    expect(outcome).toBe(PushOutcome.Sent);
    expect(sender.sent).toEqual(targets.map((target) => ({ target, message })));
  });

  it('sends nothing to a user without devices', async () => {
    const sender = new InMemoryPushSender();

    const outcome = await new DeliverPushUseCase(
      new FixedTargets([]),
      sender,
    ).deliver(ANA, message);

    expect(outcome).toBe(PushOutcome.Sent);
    expect(sender.sent).toEqual([]);
  });

  it('skips the push when the none sender delivers to none of the devices', async () => {
    await expect(
      new DeliverPushUseCase(
        new FixedTargets(targets),
        new NonePushSender(),
      ).deliver(ANA, message),
    ).resolves.toBe(PushOutcome.Skipped);
  });
});
