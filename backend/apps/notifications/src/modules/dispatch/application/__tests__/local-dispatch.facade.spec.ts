import { DispatchHarness } from '../../__tests__/utils/index.js';

describe('LocalDispatchFacade', () => {
  it('notifies through the use case and returns its channels', async () => {
    const harness = new DispatchHarness();

    const channels = await harness.facade.notify(harness.input());

    expect(channels.length).toBeGreaterThan(0);
    expect(harness.inbox.stored.size).toBe(1);
  });

  it('erases the deliveries of the user and returns them for the restore', async () => {
    const harness = new DispatchHarness();
    await harness.facade.notify(harness.input());
    const before = harness.deliveries.all().map(({ id }) => id);

    const erased = await harness.facade.eraseUser(DispatchHarness.ANA);

    expect(erased.map(({ id }) => id).sort()).toEqual(before.sort());
    expect(harness.deliveries.all()).toEqual([]);
  });

  it('erases nothing when repeated', async () => {
    const harness = new DispatchHarness();
    await harness.facade.notify(harness.input());
    await harness.facade.eraseUser(DispatchHarness.ANA);

    await expect(
      harness.facade.eraseUser(DispatchHarness.ANA),
    ).resolves.toEqual([]);
  });
});
