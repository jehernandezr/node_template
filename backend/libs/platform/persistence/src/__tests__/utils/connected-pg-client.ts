import { EventEmitter } from 'node:events';

/**
 * Client for the `Client` option of a `pg` pool that connects at once and never talks to a server, so the real pool
 * logic (its size limit and its checkout timeout) runs without a database.
 */
export class ConnectedPgClient extends EventEmitter {
  readonly _queryable = true;
  readonly _ending = false;

  /**
   * Connects at once.
   * @param callback Called with no error on the next tick.
   */
  connect(callback: (error?: Error) => void): void {
    process.nextTick(() => callback());
  }

  /**
   * Whether the client is connected; always true.
   * @returns True.
   */
  isConnected(): boolean {
    return true;
  }

  /**
   * Ends the client.
   * @param callback Called on the next tick, when given.
   */
  end(callback?: () => void): void {
    process.nextTick(() => {
      this.emit('end');
      callback?.();
    });
  }
}
