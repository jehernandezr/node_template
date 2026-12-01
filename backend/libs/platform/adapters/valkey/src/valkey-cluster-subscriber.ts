import type { Cluster } from 'iovalkey';
import type { ValkeyClusterReadiness } from './valkey-cluster-readiness.js';
import { ValkeyCommand } from './valkey-command.enum.js';
import type {
  ValkeyMessageListener,
  ValkeySubscriberClient,
} from './valkey-subscriber-connection.js';

/**
 * The subscriber connection over a cluster client. A subscription sent while the client reconnects waits for it to
 * be ready, for at most one connect timeout, and is refused without being sent if it is not.
 */
export class ValkeyClusterSubscriber implements ValkeySubscriberClient {
  constructor(
    private readonly cluster: Cluster,
    private readonly readiness: ValkeyClusterReadiness,
  ) {}

  /**
   * Subscribes to channels once the client is ready.
   * @param channels The channels.
   * @returns The reply of the server.
   * @throws ValkeyUnavailableError without subscribing when the client is not ready within one connect timeout.
   */
  subscribe(...channels: string[]): Promise<unknown> {
    return this.readiness.run(ValkeyCommand.Subscribe, () =>
      this.cluster.subscribe(...channels),
    );
  }

  /**
   * Unsubscribes from channels once the client is ready.
   * @param channels The channels.
   * @returns The reply of the server.
   * @throws ValkeyUnavailableError without unsubscribing when the client is not ready within one connect timeout.
   */
  unsubscribe(...channels: string[]): Promise<unknown> {
    return this.readiness.run(ValkeyCommand.Unsubscribe, () =>
      this.cluster.unsubscribe(...channels),
    );
  }

  /**
   * Hears the messages of the subscribed channels.
   * @param event `message`.
   * @param listener Who hears them.
   * @returns The client.
   */
  on(event: 'message', listener: ValkeyMessageListener): unknown {
    return this.cluster.on(event, listener);
  }

  /**
   * Stops a listener from hearing the messages.
   * @param event `message`.
   * @param listener The listener.
   * @returns The client.
   */
  off(event: 'message', listener: ValkeyMessageListener): unknown {
    return this.cluster.off(event, listener);
  }

  /**
   * Closes the client after the server answers what it already received.
   * @returns The reply of the server.
   */
  quit(): Promise<unknown> {
    return this.cluster.quit();
  }

  /** Cuts the client at once. */
  disconnect(): void {
    this.cluster.disconnect();
  }
}
