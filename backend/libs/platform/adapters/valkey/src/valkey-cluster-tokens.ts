import type { Clock } from '@platform/kernel';
import type { Valkey } from 'iovalkey';
import type { ValkeyTokenAuth } from './valkey-token-auth.js';

/**
 * The IAM tokens of a cluster client. Every node connection requests its own token before it connects. iovalkey also
 * opens connections it never reconnects, the slot refresher and the subscriber, by copying the options of a node;
 * those read the newest token, which is renewed once it is older than {@link ValkeyClusterTokens.RENEW_AFTER_MS}, well
 * inside the 15 minutes a token is accepted.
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
   * Makes a node connection authenticate with a token requested for it on every connect, and makes every copy of its
   * options carry the newest token.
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
      const connected = this.next().then(() => connect());
      if (callback !== undefined) {
        connected.then(
          () => callback(null),
          (error: Error) => callback(error),
        );
      }
      return connected;
    };
  }
}
