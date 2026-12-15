import { ValkeyCommand } from './valkey-command.enum.ts';
import type {
  ValkeyMessageListener,
  ValkeySubscriberConnection,
} from './valkey-subscriber-connection.ts';
import type { ValkeySubscriberSource } from './valkey-subscriber-source.ts';
import { ValkeyUnexpectedReplyError } from './valkey-unexpected-reply.error.ts';

/** How a `ValkeyChannelSubscription` reads its channel. */
export interface ValkeyChannelOptions<T> {
  /** Name of the pub/sub channel. */
  readonly channel: string;
  /** Reads a message; `null` when it is malformed. */
  readonly decode: (message: string) => T | null;
  /** What a valid message is, for the error of a malformed one. */
  readonly expected: string;
  /** Receives malformed messages and handler failures; they never stop the channel. */
  readonly onError: (error: unknown) => void;
}

/**
 * The handlers of one Valkey pub/sub channel over a single subscription: it subscribes when the first handler arrives
 * and unsubscribes when the last one leaves. Delivery is at most once and only to the processes connected at that
 * moment.
 */
export class ValkeyChannelSubscription<T> {
  private readonly handlers = new Set<(value: T) => unknown>();
  private readonly listener: ValkeyMessageListener;
  private subscription: ValkeySubscriberConnection | null = null;

  constructor(
    private readonly subscribers: ValkeySubscriberSource,
    private readonly options: ValkeyChannelOptions<T>,
  ) {
    this.listener = (channel, message) => this.deliver(channel, message);
  }

  /**
   * Adds a handler and subscribes to the channel if it is the first one. The handler is wrapped, so the same function
   * can be added twice and each returned function removes only its own entry.
   * @param handler Receives each decoded message.
   * @returns Removes the handler, and unsubscribes when no handler is left.
   * @throws The subscription error, after removing the handler, when the first subscription fails.
   */
  async add(handler: (value: T) => unknown): Promise<() => Promise<void>> {
    const entry = (value: T): unknown => handler(value);
    const first = this.handlers.size === 0;
    this.handlers.add(entry);
    if (first) {
      try {
        await this.listen();
      } catch (error) {
        this.handlers.delete(entry);
        throw error;
      }
    }
    return async () => {
      if (!this.handlers.delete(entry) || this.handlers.size > 0) {
        return;
      }
      await this.stopListening();
    };
  }

  private async listen(): Promise<void> {
    const connection = await this.subscribers.connection();
    connection.on('message', this.listener);
    try {
      await connection.subscribe(this.options.channel);
    } catch (error) {
      connection.off('message', this.listener);
      throw error;
    }
    this.subscription = connection;
  }

  private async stopListening(): Promise<void> {
    const connection = this.subscription;
    this.subscription = null;
    if (connection === null) {
      return;
    }
    connection.off('message', this.listener);
    await connection.unsubscribe(this.options.channel);
  }

  private deliver(channel: string, message: string): void {
    if (channel !== this.options.channel) {
      return;
    }
    const value = this.options.decode(message);
    if (value === null) {
      this.options.onError(
        new ValkeyUnexpectedReplyError(
          ValkeyCommand.Publish,
          this.options.expected,
        ),
      );
      return;
    }
    for (const handler of this.handlers) {
      Promise.resolve()
        .then(() => handler(value))
        .catch((error: unknown) => this.options.onError(error));
    }
  }
}
