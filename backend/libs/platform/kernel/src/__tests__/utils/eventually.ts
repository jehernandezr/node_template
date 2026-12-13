/** Waits for a condition to hold, checking it again on every turn of the event loop up to a maximum time. */
export class Eventually {
  static readonly DEFAULT_TIMEOUT_MS = 5_000;

  /**
   * Resolves once the check returns true.
   *
   * @param check Condition to wait for; it may query a real server.
   * @param timeoutMs Time after which the wait fails instead of hanging the test.
   * @throws Error when the condition does not hold within `timeoutMs`.
   */
  static async until(
    check: () => boolean | Promise<boolean>,
    timeoutMs = Eventually.DEFAULT_TIMEOUT_MS,
  ): Promise<void> {
    const deadline = performance.now() + timeoutMs;
    while (!(await check())) {
      if (performance.now() > deadline) {
        throw new Error(`condition not met within ${timeoutMs} ms`);
      }
      await new Promise<void>((resolve) => setImmediate(resolve));
    }
  }
}
