import { ClientPlatform, type PushTarget } from '@contracts/identity';
import {
  NotificationChannel,
  PushEvent,
  PushKind,
} from '@contracts/notifications';
import { DispatchHarness } from '../../__tests__/utils/index.ts';

const pushDelivery = (harness: DispatchHarness) =>
  harness.deliveries
    .all()
    .find((delivery) => delivery.channel === NotificationChannel.Push);

const report = (
  harness: DispatchHarness,
  event: PushEvent,
  deliveryId: string,
) =>
  harness.receipts.execute({
    tenantId: DispatchHarness.TENANT,
    userId: DispatchHarness.ANA.userId,
    deliveryId,
    event,
  });

describe('push receipts', () => {
  it('sends the push with its kind and where the device reports it', async () => {
    const harness = new DispatchHarness();

    await harness.notifyUser.notify(harness.input());

    const delivery = pushDelivery(harness);
    expect(harness.push.sent[0]?.message).toEqual(
      expect.objectContaining({
        kind: PushKind.Notification,
        receipt: {
          tenantId: DispatchHarness.TENANT,
          userId: DispatchHarness.ANA.userId,
          deliveryId: delivery?.id,
        },
      }),
    );
  });

  it('records the first arrival and the first opening, and an opening counts as an arrival', async () => {
    const harness = new DispatchHarness();
    await harness.notifyUser.notify(harness.input());
    const deliveryId = pushDelivery(harness)?.id ?? '';
    const opened = harness.clock.now();

    expect(await report(harness, PushEvent.Opened, deliveryId)).toBe(true);
    harness.clock.advance(60_000);
    await report(harness, PushEvent.Delivered, deliveryId);
    await report(harness, PushEvent.Opened, deliveryId);

    expect(pushDelivery(harness)).toEqual(
      expect.objectContaining({ deliveredAt: opened, openedAt: opened }),
    );
  });

  it('ignores a report that names no push delivery', async () => {
    const harness = new DispatchHarness();
    await harness.notifyUser.notify(harness.input());
    const email = harness.deliveries
      .all()
      .find((delivery) => delivery.channel === NotificationChannel.Email);

    expect(await report(harness, PushEvent.Delivered, email?.id ?? '')).toBe(
      false,
    );
    expect(
      await report(
        harness,
        PushEvent.Delivered,
        DispatchHarness.ids.next().toString(),
      ),
    ).toBe(false);
  });
});

describe('WakeDeviceUseCase', () => {
  const target: PushTarget = {
    deviceId: DispatchHarness.ids.next().toString(),
    platform: ClientPlatform.Android,
    pushToken: 'token-android',
  };

  it('sends the device the approval push in the language of the user', async () => {
    const harness = new DispatchHarness();

    const sent = await harness.wakeDevice.execute({
      user: DispatchHarness.ANA,
      target,
    });

    expect(sent).toBe(true);
    expect(harness.push.sent).toEqual([
      {
        user: DispatchHarness.ANA,
        target,
        message: expect.objectContaining({
          kind: PushKind.DeviceApproval,
          title: 'Aprueba el nuevo dispositivo',
        }),
      },
    ]);
    expect(harness.push.sent[0]?.message.receipt).toBeUndefined();
  });

  it('sends nothing to a user notifications does not know', async () => {
    const harness = new DispatchHarness();

    const sent = await harness.wakeDevice.execute({
      user: {
        ...DispatchHarness.ANA,
        userId: DispatchHarness.ids.next().toString(),
      },
      target,
    });

    expect(sent).toBe(false);
    expect(harness.push.sent).toEqual([]);
  });
});
