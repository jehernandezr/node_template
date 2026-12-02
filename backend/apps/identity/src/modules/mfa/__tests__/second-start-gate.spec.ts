import { SecondStartGate } from './utils/second-start-gate.js';

describe('SecondStartGate', () => {
  const settled = async (promise: Promise<void>): Promise<boolean> => {
    let done = false;
    void promise.then(() => {
      done = true;
    });
    await new Promise((resolve) => setImmediate(resolve));
    return done;
  };

  it('holds the first lookup while only one start arrived', async () => {
    const gate = new SecondStartGate();
    gate.locking();

    await expect(settled(gate.lookingUp())).resolves.toBe(false);
  });

  it('lets the first lookup read once a second start takes the lock after it', async () => {
    const gate = new SecondStartGate();
    gate.locking();
    const first = gate.lookingUp();

    gate.locking();

    await expect(settled(first)).resolves.toBe(true);
  });

  it('lets the first lookup read when the second start took the lock before it', async () => {
    const gate = new SecondStartGate();
    gate.locking();
    gate.locking();

    await expect(settled(gate.lookingUp())).resolves.toBe(true);
  });

  it('lets the first lookup read when a second start looks up without a lock', async () => {
    const gate = new SecondStartGate();
    const first = gate.lookingUp();

    const second = gate.lookingUp();

    await expect(settled(first)).resolves.toBe(true);
    await expect(settled(second)).resolves.toBe(true);
  });
});
