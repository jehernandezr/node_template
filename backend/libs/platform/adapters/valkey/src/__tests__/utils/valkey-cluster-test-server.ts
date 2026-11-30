import { randomUUID } from 'node:crypto';
import { ContainerRuntime } from '@platform/kernel/test-utils';
import { Cluster, Valkey } from 'iovalkey';
import {
  GenericContainer,
  Wait,
  type StartedTestContainer,
} from 'testcontainers';
import { FreePorts } from './free-ports.js';
import { PollUntil } from './poll-until.js';

/**
 * A three-node Valkey cluster with the Bloom module in one container, every slot on one of three primaries and no
 * replica, as a serverless cache serves it behind the cluster protocol. Each node listens on a free port of the host
 * and publishes it as itself, so the slot map it announces (`127.0.0.1:<port>`) is the address a client on the host
 * reaches. The service user has the ACL Terraform gives each service on every node.
 */
export class ValkeyClusterTestServer {
  static readonly IMAGE = 'valkey/valkey-bundle:8.1';
  static readonly HOST = '127.0.0.1';
  private static readonly NODES = 3;
  private static readonly BUS_PORT_BASE = 17_000;
  private static readonly NODE_SCRIPT = '/usr/local/bin/cluster-node.sh';
  private static readonly NODE_SCRIPT_SOURCE = [
    '#!/bin/sh',
    'port="$1"; bus="$2"; shift 2',
    'modules=""',
    'for module in /usr/lib/valkey/*.so; do modules="$modules --loadmodule $module"; done',
    'exec valkey-server --port "$port" --cluster-enabled yes --cluster-port "$bus" \\',
    '  --cluster-config-file "nodes-$port.conf" --cluster-announce-hostname 127.0.0.1 \\',
    "  --cluster-preferred-endpoint-type hostname --save '' --appendonly no --protected-mode no \\",
    '  $modules "$@"',
    '',
  ].join('\n');

  /** Password of the service user. It is generated on each run and is not written anywhere. */
  readonly password = randomUUID();

  private container: StartedTestContainer | undefined;
  private nodePorts: number[] = [];
  private readonly clients: Cluster[] = [];
  private admin: Cluster | undefined;

  /**
   * @param prefix Key prefix and user name of the service.
   */
  constructor(readonly prefix: string) {}

  /** Starts the nodes, forms the cluster and creates the service user on every node. */
  async start(): Promise<void> {
    this.nodePorts = await FreePorts.take(ValkeyClusterTestServer.NODES);
    const nodes = this.nodePorts
      .map((port, index) => `${this.nodeCommand(port, index)} &`)
      .join(' ');
    this.container = await new GenericContainer(ValkeyClusterTestServer.IMAGE)
      .withAutoCleanup(new ContainerRuntime(process.env).autoCleanup())
      .withExposedPorts(
        ...this.nodePorts.map((port) => ({ container: port, host: port })),
      )
      .withCopyContentToContainer([
        {
          content: ValkeyClusterTestServer.NODE_SCRIPT_SOURCE,
          target: ValkeyClusterTestServer.NODE_SCRIPT,
          mode: 0o755,
        },
      ])
      .withEntrypoint(['sh', '-c'])
      .withCommand([`${nodes} exec sleep infinity`])
      .withWaitStrategy(
        Wait.forLogMessage(
          /Ready to accept connections/,
          ValkeyClusterTestServer.NODES,
        ),
      )
      .start();
    await this.exec([
      'valkey-cli',
      '--cluster',
      'create',
      ...this.nodePorts.map((port) => `127.0.0.1:${port}`),
      '--cluster-replicas',
      '0',
      '--cluster-yes',
    ]);
    await this.awaitHealthy();
    this.admin = this.connectAs();
  }

  /** Closes every connection and removes the container. */
  async stop(): Promise<void> {
    await Promise.all(
      this.clients.map((client) => client.quit().catch(() => 0)),
    );
    await this.container?.stop();
  }

  /** The port of the first node, which seeds every client. */
  get port(): number {
    const [seed] = this.nodePorts;
    if (seed === undefined) {
      throw new Error('the cluster is not started');
    }
    return seed;
  }

  /** The ports of the three nodes. */
  get ports(): readonly number[] {
    return this.nodePorts;
  }

  /**
   * Returns the environment variables of a service that connects to this cluster, without authentication.
   * @returns `SERVICE_NAME`, `VALKEY_HOST`, `VALKEY_PORT` and `VALKEY_CLUSTER`.
   */
  environment(): Record<string, string> {
    return {
      SERVICE_NAME: this.prefix,
      VALKEY_HOST: ValkeyClusterTestServer.HOST,
      VALKEY_PORT: String(this.port),
      VALKEY_CLUSTER: 'true',
    };
  }

  /** Opens a new cluster connection as the service user, as another process would have it. */
  connect(): Cluster {
    return this.connectAs({
      username: this.prefix,
      password: this.password,
    });
  }

  /** The administrative cluster connection, without the service ACL. */
  get superuser(): Cluster {
    if (this.admin === undefined) {
      throw new Error('the cluster is not started');
    }
    return this.admin;
  }

  /** Empties every node. */
  async flush(): Promise<void> {
    await this.onEveryNode((node) => node.call('FLUSHALL'));
  }

  /**
   * Lists the keys that match a pattern on every node.
   * @param pattern `KEYS` glob.
   * @returns The matching keys.
   */
  async keys(pattern: string): Promise<string[]> {
    const found = await this.onEveryNode(
      async (node) => (await node.call('KEYS', pattern)) as string[],
    );
    return found.flat();
  }

  /**
   * Creates a user on every node.
   * @param rules The rules of `ACL SETUSER` after the name.
   * @param name The user name.
   */
  async createUser(name: string, ...rules: string[]): Promise<void> {
    await this.onEveryNode((node) =>
      node.call('ACL', 'SETUSER', name, 'reset', ...rules),
    );
  }

  /**
   * Shuts one node down and starts it again with its cluster configuration, its keys lost, as a replaced node of a
   * serverless cache. It returns once the cluster serves every slot again and the service user exists on the node.
   * @param index Which node, from 0.
   */
  async restartNode(index: number): Promise<void> {
    const port = this.portOf(index);
    await this.shutdown(port);
    await this.startNode(port, index);
    await this.awaitHealthy();
  }

  /** Shuts every node down, as a cluster that is lost. */
  async stopNodes(): Promise<void> {
    await Promise.all(this.nodePorts.map((port) => this.shutdown(port)));
  }

  /** Starts every node again and waits until the cluster serves every slot. */
  async startNodes(): Promise<void> {
    await Promise.all(
      this.nodePorts.map((port, index) => this.startNode(port, index)),
    );
    await this.awaitHealthy();
  }

  /**
   * Opens a new cluster connection, as the service user with its credentials or, without them, as the default user.
   * @param credentials `username` and `password` of the user.
   * @returns The connection, which `stop` closes.
   */
  connectAs(credentials: Record<string, string> = {}): Cluster {
    const client = new Cluster(
      [{ host: ValkeyClusterTestServer.HOST, port: this.port }],
      {
        lazyConnect: true,
        redisOptions: { commandTimeout: 5_000, ...credentials },
      },
    );
    client.on('error', () => undefined);
    this.clients.push(client);
    return client;
  }

  private async onEveryNode<T>(
    action: (node: Valkey) => Promise<T>,
  ): Promise<T[]> {
    return Promise.all(
      this.nodePorts.map(async (port) => {
        const node = new Valkey({
          host: ValkeyClusterTestServer.HOST,
          port,
          lazyConnect: true,
        });
        node.on('error', () => undefined);
        try {
          return await action(node);
        } finally {
          node.disconnect();
        }
      }),
    );
  }

  private async awaitHealthy(): Promise<void> {
    await PollUntil.run(async () => {
      const states = await this.onEveryNode((node) =>
        node.call('CLUSTER', 'INFO').catch(() => ''),
      ).catch(() => ['']);
      return states.every((state) =>
        String(state).includes('cluster_state:ok'),
      );
    }, 60_000);
    await this.createUser(
      this.prefix,
      'on',
      `>${this.password}`,
      `~${this.prefix}:*`,
      `&${this.prefix}:*`,
      '+@all',
      '-@dangerous',
    );
  }

  private async shutdown(port: number): Promise<void> {
    await this.exec([
      'valkey-cli',
      '-p',
      String(port),
      'shutdown',
      'nosave',
    ]).catch(() => undefined);
  }

  private async startNode(port: number, index: number): Promise<void> {
    await this.exec([
      'sh',
      '-c',
      `${this.nodeCommand(port, index)} --daemonize yes`,
    ]);
  }

  private nodeCommand(port: number, index: number): string {
    return `${ValkeyClusterTestServer.NODE_SCRIPT} ${port} ${ValkeyClusterTestServer.BUS_PORT_BASE + index}`;
  }

  private portOf(index: number): number {
    const port = this.nodePorts[index];
    if (port === undefined) {
      throw new Error(`the cluster has no node ${index}`);
    }
    return port;
  }

  private async exec(command: string[]): Promise<string> {
    if (this.container === undefined) {
      throw new Error('the cluster is not started');
    }
    const result = await this.container.exec(command);
    if (result.exitCode !== 0) {
      throw new Error(`${command.join(' ')}: ${result.output}`);
    }
    return result.output;
  }
}
