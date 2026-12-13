import { randomUUID } from 'node:crypto';
import { SystemClock } from '@platform/kernel';
import { ContainerRuntime, Eventually } from '@platform/kernel/test-utils';
import { Cluster, Valkey } from 'iovalkey';
import {
  GenericContainer,
  Wait,
  type StartedTestContainer,
} from 'testcontainers';
import { ValkeyAuthMode } from '../../../valkey-auth-mode.enum.ts';
import { ValkeyClientFactory } from '../../../valkey-client-factory.ts';
import type { ValkeyClient } from '../../../valkey-client.ts';
import { ValkeyCommandExecutor } from '../../../valkey-command-executor.ts';
import { ValkeyCircuit } from '../../../valkey-circuit.ts';
import { ValkeyErrorTranslator } from '../../../valkey-error-translator.ts';
import { ValkeySubscriberSource } from '../../../valkey-subscriber-source.ts';
import { valkeyConfigSchema } from '../../../valkey.config.ts';
import { DeferredCommandRunner } from '../doubles/deferred-command-runner.ts';
import { FreePorts } from './free-ports.ts';
import { PasswordTokenProvider } from '../doubles/password-token-provider.ts';
import { PlainTextConnectionResolver } from '../doubles/plain-text-connection-resolver.ts';
import { ValkeyClusterUser } from './valkey-cluster-user.enum.ts';

/**
 * A three-node Valkey cluster with the Bloom module in one container, every slot on one of three primaries and no
 * replica, as a serverless cache serves it behind the cluster protocol. Each node listens on a free port of the host
 * and publishes it as itself, so the slot map it announces (`127.0.0.1:<port>`) is the address a client on the host
 * reaches. The service user has the ACL Terraform gives each service on every node. Every client a test runs the
 * adapters on comes from `ValkeyClientFactory` with `VALKEY_CLUSTER=true`, as a service opens it; only the
 * administrative connection is a bare cluster client.
 */
export class ValkeyClusterTestServer {
  static readonly IMAGE = 'valkey/valkey-bundle:8.1';
  static readonly HOST = '127.0.0.1';
  private static readonly NODES = 3;
  private static readonly BUS_PORT_BASE = 17_000;
  private static readonly COMMAND_TIMEOUT_MS = 5_000;
  private static readonly CACHE_NAME = 'cluster-test';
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
  private readonly clients: ValkeyClient[] = [];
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
    this.admin = new Cluster(
      [{ host: ValkeyClusterTestServer.HOST, port: this.port }],
      {
        lazyConnect: true,
        redisOptions: {
          commandTimeout: ValkeyClusterTestServer.COMMAND_TIMEOUT_MS,
        },
      },
    );
    this.admin.on('error', () => undefined);
    this.clients.push(this.admin);
  }

  /** Cuts every connection and removes the container. */
  async stop(): Promise<void> {
    for (const client of this.clients) {
      client.disconnect();
    }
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

  /**
   * Opens a client through `ValkeyClientFactory`, as another process of the service would have it.
   * @param user Who it connects as.
   * @returns The client, which `stop` closes.
   */
  async connect(user = ValkeyClusterUser.Service): Promise<ValkeyClient> {
    const client = await this.factory(user).create();
    client.on('error', () => undefined);
    this.clients.push(client);
    return client;
  }

  /**
   * Builds the command executor of a service over a new client from the factory.
   * @param user Who its client connects as.
   * @returns The executor; its client opens in the background.
   */
  executor(user = ValkeyClusterUser.Service): ValkeyCommandExecutor {
    const factory = this.factory(user);
    return new ValkeyCommandExecutor(
      new DeferredCommandRunner(
        this.connect(user).then((client) => factory.commandRunner(client)),
      ),
      new ValkeyErrorTranslator(),
      new ValkeyCircuit(new SystemClock()),
    );
  }

  /**
   * Provides a subscriber connection from the factory, as `ValkeyModule` does.
   * @param user Who it connects as.
   * @returns The source; whoever creates it closes it.
   */
  subscribers(user = ValkeyClusterUser.Service): ValkeySubscriberSource {
    return new ValkeySubscriberSource({
      create: async () =>
        this.factory(user).subscriber(await this.connect(user)),
    });
  }

  /**
   * Returns the factory a service with this identity builds from its configuration.
   * @param user Who its clients connect as.
   * @returns The factory.
   */
  factory(user = ValkeyClusterUser.Service): ValkeyClientFactory {
    const runtime = {
      commandTimeoutMs: ValkeyClusterTestServer.COMMAND_TIMEOUT_MS,
    };
    if (user === ValkeyClusterUser.Default) {
      return new ValkeyClientFactory(
        new PlainTextConnectionResolver(),
        valkeyConfigSchema.parse(this.environment()),
        runtime,
        undefined,
        new SystemClock(),
      );
    }
    return new ValkeyClientFactory(
      new PlainTextConnectionResolver(),
      valkeyConfigSchema.parse({
        ...this.environment(),
        VALKEY_TLS: 'true',
        VALKEY_USER: this.prefix,
        VALKEY_AUTH: ValkeyAuthMode.IamServerless,
        VALKEY_CACHE_NAME: ValkeyClusterTestServer.CACHE_NAME,
      }),
      runtime,
      new PasswordTokenProvider(this.password),
      new SystemClock(),
    );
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
   * Sends one command to every node on a connection of its own.
   * @param args The command and its arguments.
   * @param credentials `username` and `password` of the user, or none for the default user.
   * @returns The reply of each node.
   */
  async callOnEveryNode(
    args: readonly string[],
    credentials: Record<string, string> = {},
  ): Promise<unknown[]> {
    const [command = '', ...rest] = args;
    return this.onEveryNode((node) => node.call(command, ...rest), credentials);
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

  private async onEveryNode<T>(
    action: (node: Valkey) => Promise<T>,
    credentials: Record<string, string> = {},
  ): Promise<T[]> {
    return Promise.all(
      this.nodePorts.map(async (port) => {
        const node = new Valkey({
          host: ValkeyClusterTestServer.HOST,
          port,
          lazyConnect: true,
          ...credentials,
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
    await Eventually.until(async () => {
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
