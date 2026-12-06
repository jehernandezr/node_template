import { PollingWait } from '../polling-wait.ts';

describe('PollingWait', () => {
  const wait = new PollingWait(5);

  it('asks again until the probe answers', async () => {
    let calls = 0;

    const value = await wait.until(
      () => Promise.resolve(++calls < 3 ? undefined : 'done'),
      1_000,
      'The answer',
    );

    expect(value).toBe('done');
    expect(calls).toBe(3);
  });

  it('names what it waited for when the time runs out', async () => {
    await expect(
      wait.until(() => Promise.resolve(undefined), 20, 'The saga'),
    ).rejects.toThrow('The saga did not arrive within 20 ms');
  });
});
