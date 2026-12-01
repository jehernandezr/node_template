import type { Clock } from '@platform/kernel';
import type { Valkey } from 'iovalkey';
import type { ValkeyTokenAuth } from './valkey-token-auth.js';

/**
 * The IAM tokens of a cluster client. A token is checked only on `AUTH` and accepted for 15 minutes. Every connection
 * the client opens to a node, including the slot refresher and the subscriber that iovalkey copies from a node,
 * authenticates with the newest token, and each node connect requests a new one for the connections that follow.
 * Reading a token older than {@link ValkeyClusterTokens.RENEW_AFTER_MS} still returns it and renews it in the
 * background, so the bound on its age comes from how often it is read: the slot refresher copies a node's options on
 * every `slotsRefreshInterval`, so a connection authenticates with a token at most `RENEW_AFTER_MS` plus one refresh
 * interval old, while the provider answers.
 */
export class ValkeyClusterTokens {
  /** Age after which reading the current token also requests a new one. */
  static readonly RENEW_AFTER_MS = 5 * 60_000;

  private latest: string | undefined;
  private issuedAt = 0;
  private renewing: Promise<string> | undefined;

  constructor(
    private readonly auth: ValkeyTokenAuth,
    private readonly clock: Clock,
  ) {}

  /**
   * Requests a new token and keeps it as the newest one.
   * @returns The new token.
   * @throws Error when the provider fails.
   */
  async next(): Promise<string> {
    const token = await this.auth.provider.token(this.auth.request);
    this.latest = token;
    this.issuedAt = this.clock.now().getTime();
    return token;
  }

  /**
   * Returns the newest token and, once it is older than {@link ValkeyClusterTokens.RENEW_AFTER_MS}, requests a new one
   * in the background for the next reader.
   * @returns The newest token, or `undefined` before the first one.
   */
  current(): string | undefined {
    const age = this.clock.now().getTime() - this.issuedAt;
    if (
      age >= ValkeyClusterTokens.RENEW_AFTER_MS &&
      this.renewing === undefined
    ) {
      this.renewing = this.next().finally(() => {
        this.renewing = undefined;
      });
      this.renewing.catch(() => undefined);
    }
    return this.latest;
  }

  /**
   * Makes every connection of a node, and every copy of its options, authenticate with the newest token, and makes
   * each connect request a new one for the connections that follow. The connect itself cannot wait for a token:
   * iovalkey queues the commands of a node only once its connect has started.
   * @param node A node connection the cluster client just created, before it connects.
   */
  attach(node: Valkey): void {
    Object.defineProperty(node.options, 'password', {
      configurable: true,
      enumerable: true,
      get: () => this.current(),
      set: () => undefined,
    });
    const connect = node.connect.bind(node);
    node.connect = (callback) => {
      this.next().catch(() => undefined);
      return connect(callback);
    };
  }
}
