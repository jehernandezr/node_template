import { setTimeout as sleep } from 'node:timers/promises';

/** Asks again at a fixed interval until a probe has an answer or the time runs out. */
export class PollingWait {
  /**
   * @param intervalMs Pause between two probes.
   */
  constructor(private readonly intervalMs: number) {}

  /**
   * Runs the probe until it answers.
   * @param probe Returns the awaited value, or `undefined` while it is not there yet.
   * @param timeoutMs How long to keep asking.
   * @param awaited What is awaited, for the error.
   * @returns The first value the probe answers.
   * @throws Error naming what was awaited when the time runs out.
   */
  async until<T>(
    probe: () => Promise<T | undefined>,
    timeoutMs: number,
    awaited: string,
  ): Promise<T> {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      const value = await probe();
      if (value !== undefined) return value;
      if (Date.now() + this.intervalMs > deadline) {
        throw new Error(`${awaited} did not arrive within ${timeoutMs} ms`);
      }
      await sleep(this.intervalMs);
    }
  }
}
