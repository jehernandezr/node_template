/** Remembers the messages already accepted, so a captured request cannot be sent again. */
export abstract class ReplayGuard {
  /**
   * Takes a key the first time it is seen and remembers it for a while.
   * @param key Key of the message.
   * @param ttlMs How long it is remembered.
   * @returns `true` the first time, `false` while it is remembered.
   */
  abstract claim(key: string, ttlMs: number): Promise<boolean>;
}
