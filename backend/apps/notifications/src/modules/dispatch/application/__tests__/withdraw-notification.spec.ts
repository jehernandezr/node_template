import { DeliveryStatus } from '../../domain/delivery.ts';
import { DispatchHarness } from '../../__tests__/utils/index.ts';

const ONE_DAY_MS = 24 * 60 * 60_000;

describe('WithdrawNotificationUseCase', () => {
  it('takes the notification out of the inbox and announces the new unread count', async () => {
    const harness = new DispatchHarness();
    const input = harness.input();
    await harness.notifyUser.notify(input);
    const frames = harness.realtime.frames.length;

    const withdrawn = await harness.withdraw.execute(
      DispatchHarness.ANA,
      input.notificationId,
    );

    expect(withdrawn).toBe(true);
    expect(harness.inbox.stored.size).toBe(0);
    expect(harness.realtime.frames.slice(frames)).toEqual([
      expect.objectContaining({ kind: 'unread-count' }),
    ]);
  });

  it('withdraws the deliveries that did not go out, so the retry job never sends them', async () => {
    const harness = new DispatchHarness();
    harness.email.failures = 1;
    const input = harness.input();
    await harness.notifyUser.notify(input);

    await harness.withdraw.execute(DispatchHarness.ANA, input.notificationId);
    harness.clock.advance(ONE_DAY_MS);
    await harness.retry.run();

    expect(harness.email.sent).toEqual([]);
    expect(
      harness.deliveries
        .all()
        .map((d) => d.status)
        .sort(),
    ).toEqual(
      [
        DeliveryStatus.Sent,
        DeliveryStatus.Sent,
        DeliveryStatus.Withdrawn,
      ].sort(),
    );
  });

  it('changes nothing when repeated and keeps a repeated notification from coming back', async () => {
    const harness = new DispatchHarness();
    const input = harness.input();
    await harness.notifyUser.notify(input);
    await harness.withdraw.execute(DispatchHarness.ANA, input.notificationId);
    const frames = harness.realtime.frames.length;

    const again = await harness.withdraw.execute(
      DispatchHarness.ANA,
      input.notificationId,
    );
    await harness.notifyUser.notify(input);

    expect(again).toBe(false);
    expect(harness.realtime.frames.length).toBe(frames);
    expect(harness.inbox.stored.size).toBe(0);
  });

  it('answers false for a notification that was never stored', async () => {
    const harness = new DispatchHarness();

    expect(
      await harness.withdraw.execute(
        DispatchHarness.ANA,
        harness.input().notificationId,
      ),
    ).toBe(false);
  });
});
