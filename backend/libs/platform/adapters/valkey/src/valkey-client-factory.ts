import type { Clock } from '@platform/kernel';
import { TimerScheduler } from '@platform/primitives';
import { Cluster, Valkey } from 'iovalkey';
import type { ValkeyAuthTokenProvider } from './valkey-auth-token-provider.js';
import type { ValkeyClient } from './valkey-client.js';
import { ValkeyClusterCommandRunner } from './valkey-cluster-command-runner.js';
import { ValkeyClusterReadiness } from './valkey-cluster-readiness.js';
import { ValkeyClusterSubscriber } from './valkey-cluster-subscriber.js';
import { ValkeyClusterTokens } from './valkey-cluster-tokens.js';
import type { ValkeyCommandRunner } from './valkey-command-runner.js';
import type { ValkeyConnectionOptions } from './valkey-connection-options.js';
import type { ValkeyConnectionResolver } from './valkey-connection-resolver.js';
import type { ValkeyRuntimeOptions } from './valkey-runtime-options.js';
import type {
  ValkeyConnectionOpener,
  ValkeySubscriberClient,
} from './valkey-subscriber-connection.js';
import type { ValkeyTokenAuth } from './valkey-token-auth.js';
import type { ValkeySettings } from './valkey.config.js';

/** Options every connection takes, standalone or a node of a cluster. */
interface ValkeyNodeOptions {
  readonly lazyConnect: boolean;
  readonly maxRetriesPerRequest: number;
  readonly connectTimeout: number;
  readonly commandTimeout: number;
  readonly connectionName?: string;
  readonly username?: string;
}

/**
 * Creates iovalkey clients from the configuration: by URL and without
 * authentication locally, or with a new IAM token on each connection on AWS,
 * standalone or, with `VALKEY_CLUSTER=true`, as a cluster client.
 * Whoever creates a client closes it with `quit()`.
 */
export class ValkeyClientFactory implements ValkeyConnectionOpener {
  private static readonly DEFAULT_CONNECT_TIMEOUT_MS = 2_000;
  private static readonly DEFAULT_COMMAND_TIMEOUT_MS = 1_000;
  /** How often a cluster client reads the slot map again, so it follows a topology change no command has hit yet. */
  private static readonly CLUSTER_SLOTS_REFRESH_MS = 60_000;

  constructor(
    private readonly resolver: ValkeyConnectionResolver,
    private readonly settings: ValkeySettings,
    private readonly runtime: ValkeyRuntimeOptions,
    private readonly authToken: ValkeyAuthTokenProvider | undefined,
    private readonly clock: Clock,
  ) {}

  /**
   * Opens a new connection. One per command client and another for the
   * pub/sub subscriber, which cannot share it. An IAM token lives 15
   * minutes and is only checked on `AUTH`; that is why each connection requests its own and
   * `client.duplicate()` is not used, since it would copy the token but not what renews it.
   * A cluster client requests a token for each node connection it opens, and is returned once its first connect ends.
   * The first connection starts here with the token in hand; failures surface in the commands and the client keeps reconnecting.
   * @returns The connected client.
   * @throws ConfigValidationError listing each inconsistent variable.
   */
  async create(): Promise<ValkeyClient> {
    const { connection, auth, cluster } = this.resolver.resolve(
      this.settings,
      this.runtime,
      this.authToken,
    );
    if (cluster && 'host' in connection) {
      return this.openCluster(connection, auth);
    }
    const client = this.open(connection);
    if (auth === undefined) {
      return client;
    }
    client.options.password = await auth.provider.token(auth.request);
    client.connect().catch(() => undefined);
    this.renewOnReconnect(client, auth);
    return client;
  }

  /**
   * Opens a new connection for the pub/sub subscriber.
   * @returns What subscribes on it.
   * @throws ConfigValidationError listing each inconsistent variable.
   */
  async openSubscriber(): Promise<ValkeySubscriberClient> {
    return this.subscriber(await this.create());
  }

  /**
   * Returns what the command executor sends commands through: the client itself, or a runner that routes the module
   * commands of a cluster client by their key and holds them while the client reconnects.
   * @param client A client this factory created.
   * @returns The command runner.
   */
  commandRunner(client: ValkeyClient): ValkeyCommandRunner {
    return client instanceof Cluster
      ? new ValkeyClusterCommandRunner(client, this.readiness(client))
      : client;
  }

  /**
   * Returns what subscribes on a connection: the client itself, or, for a cluster client, a subscriber that holds a
   * subscription while the client reconnects.
   * @param client A client this factory created.
   * @returns The subscriber connection.
   */
  subscriber(client: ValkeyClient): ValkeySubscriberClient {
    return client instanceof Cluster
      ? new ValkeyClusterSubscriber(client, this.readiness(client))
      : client;
  }

  /**
   * Connects on the first command, retries a command only once while
   * reconnecting (so an outage fails fast and the breaker can open) and bounds each command.
   */
  private open(options: ValkeyConnectionOptions): Valkey {
    const common = this.nodeOptions(options);
    return 'url' in options
      ? new Valkey(options.url, common)
      : new Valkey({
          ...common,
          host: options.host,
          port: options.port,
          tls: options.tls ? {} : undefined,
        });
  }

  /**
   * Opens a cluster client seeded with the cache endpoint and waits for its first connect, so its first commands find
   * the slot map. Its node connections take the options of a standalone one; the host names the server announces are
   * kept for TLS instead of being resolved to addresses. The client queues nothing itself: the runner and the
   * subscriber hold a command for at most one connect timeout while it reconnects, so a lost cluster never runs a
   * command long after its caller gave up.
   */
  private async openCluster(
    options: Extract<ValkeyConnectionOptions, { readonly host: string }>,
    auth: ValkeyTokenAuth | undefined,
  ): Promise<Cluster> {
    const perNode = this.nodeOptions(options);
    const cluster = new Cluster([{ host: options.host, port: options.port }], {
      lazyConnect: true,
      enableOfflineQueue: false,
      slotsRefreshInterval: ValkeyClientFactory.CLUSTER_SLOTS_REFRESH_MS,
      dnsLookup: (address, callback) => callback(null, address),
      redisOptions: {
        ...perNode,
        tls: options.tls ? {} : undefined,
      },
    });
    if (auth !== undefined) {
      const tokens = new ValkeyClusterTokens(auth, this.clock);
      cluster.on('+node', (node: Valkey) => tokens.attach(node));
      await tokens.next();
    }
    await this.firstConnect(
      cluster,
      perNode.connectTimeout + perNode.commandTimeout,
    );
    return cluster;
  }

  /**
   * Starts connecting and waits until the client is ready or its attempt fails. A ready check that keeps failing
   * leaves the attempt unsettled, so the wait also ends after one connect timeout plus one command timeout.
   */
  private async firstConnect(cluster: Cluster, boundMs: number): Promise<void> {
    let cancel: () => void = () => undefined;
    const bound = new Promise<void>((resolve) => {
      cancel = TimerScheduler.armDetached(boundMs, resolve);
    });
    await Promise.race([cluster.connect().catch(() => undefined), bound]);
    cancel();
  }

  private readiness(cluster: Cluster): ValkeyClusterReadiness {
    return new ValkeyClusterReadiness(
      cluster,
      cluster.options.redisOptions?.connectTimeout ??
        ValkeyClientFactory.DEFAULT_CONNECT_TIMEOUT_MS,
    );
  }

  private nodeOptions(options: ValkeyConnectionOptions): ValkeyNodeOptions {
    return {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      connectTimeout:
        options.connectTimeoutMs ??
        ValkeyClientFactory.DEFAULT_CONNECT_TIMEOUT_MS,
      commandTimeout:
        options.commandTimeoutMs ??
        ValkeyClientFactory.DEFAULT_COMMAND_TIMEOUT_MS,
      connectionName: options.connectionName,
      username: options.username,
    };
  }

  /**
   * Sets a new password before each reconnection: iovalkey calls
   * `connect()` again after an outage and reads `options.password` when sending `AUTH`.
   */
  private renewOnReconnect(client: Valkey, auth: ValkeyTokenAuth): void {
    const connect = client.connect.bind(client);
    let refreshing: Promise<void> | undefined;
    client.connect = (callback) => {
      refreshing ??= auth.provider
        .token(auth.request)
        .then((token) => {
          client.options.password = token;
        })
        .finally(() => {
          refreshing = undefined;
        });
      const connected = refreshing.then(() => connect());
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
