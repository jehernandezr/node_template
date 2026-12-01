import type { ValkeyClientFactory } from './valkey-client-factory.js';
import type {
  ValkeyConnectionOpener,
  ValkeySubscriberClient,
} from './valkey-subscriber-connection.js';

/** Opens each pub/sub subscriber connection through `ValkeyClientFactory`, on a client of its own. */
export class ValkeySubscriberOpener implements ValkeyConnectionOpener {
  constructor(private readonly factory: ValkeyClientFactory) {}

  /**
   * Opens a new client and returns what subscribes on it.
   * @returns The subscriber connection.
   * @throws ConfigValidationError listing each inconsistent variable.
   */
  async create(): Promise<ValkeySubscriberClient> {
    return this.factory.subscriber(await this.factory.create());
  }
}
