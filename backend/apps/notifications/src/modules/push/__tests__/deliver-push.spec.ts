import { PushKind } from '@contracts/notifications';
import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { ClientPlatform, type PushTarget } from '@contracts/identity';
import type { UserRef } from '@contracts/platform';
import type { PushMessage } from '../domain/push-message.ts';
import { PushOutcome } from '../domain/push-outcome.enum.ts';
import { PushReceipts, type PushReceipt } from '../domain/push-receipt.ts';
import { PushSender } from '../ports/push-sender.ts';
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
  readonly forgotten: PushTarget[] = [];

  constructor(private readonly targets: readonly PushTarget[]) {
    super();
  }

  override async targetsOf(): Promise<readonly PushTarget[]> {
    return this.targets;
  }

  override async forget(_user: UserRef, target: PushTarget): Promise<void> {
    this.forgotten.push(target);
  }
}

/** Answers each device token with the receipt or the failure scripted for it. */
class ScriptedSender extends PushSender {
  constructor(private readonly answers: Record<string, PushReceipt | Error>) {
    super();
  }

  override async send(target: PushTarget): Promise<PushReceipt> {
    const answer = this.answers[target.pushToken];
    if (answer === undefined || answer instanceof Error) {
      throw answer ?? new Error('unexpected device');
    }
    return answer;
  }
}

const message: PushMessage = {
  notificationId: ids.next().toString(),
  title: 'Invoice issued',
  body: 'Invoice F-0042 was issued.',
  kind: PushKind.Notification,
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

  it('drops the tokens the provider no longer knows and sends to the rest', async () => {
    const directory = new FixedTargets(targets);

    const outcome = await new DeliverPushUseCase(
      directory,
      new ScriptedSender({
        'device-ios': PushReceipts.unregistered,
        'device-android': PushReceipts.sent('fcm-1'),
      }),
    ).deliver(ANA, message);

    expect(outcome).toBe(PushOutcome.Sent);
    expect(directory.forgotten).toEqual([targets[0]]);
  });

  it('skips the push when every token is unregistered', async () => {
    await expect(
      new DeliverPushUseCase(
        new FixedTargets(targets),
        new ScriptedSender({
          'device-ios': PushReceipts.unregistered,
          'device-android': PushReceipts.unregistered,
        }),
      ).deliver(ANA, message),
    ).resolves.toBe(PushOutcome.Skipped);
  });

  it('fails the delivery when a provider fails, after dropping the dead tokens', async () => {
    const directory = new FixedTargets(targets);

    await expect(
      new DeliverPushUseCase(
        directory,
        new ScriptedSender({
          'device-ios': new Error('APNs answered 503'),
          'device-android': PushReceipts.unregistered,
        }),
      ).deliver(ANA, message),
    ).rejects.toThrow('APNs answered 503');
    expect(directory.forgotten).toEqual([targets[1]]);
  });

  describe('to one device', () => {
    const [ios, android] = targets as [PushTarget, PushTarget];

    it('sends only to that device', async () => {
      const sender = new InMemoryPushSender();

      const outcome = await new DeliverPushUseCase(
        new FixedTargets(targets),
        sender,
      ).deliverTo(ANA, android, message);

      expect(outcome).toBe(PushOutcome.Sent);
      expect(sender.sent).toEqual([{ target: android, message }]);
    });

    it('drops the token the provider no longer knows and reports the push skipped', async () => {
      const directory = new FixedTargets(targets);

      const outcome = await new DeliverPushUseCase(
        directory,
        new ScriptedSender({ [ios.pushToken]: PushReceipts.unregistered }),
      ).deliverTo(ANA, ios, message);

      expect(outcome).toBe(PushOutcome.Skipped);
      expect(directory.forgotten).toEqual([ios]);
    });
  });
});
