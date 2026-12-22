import { createServer, type AddressInfo } from 'node:net';
import {
  GenericContainer,
  Wait,
  type StartedTestContainer,
} from 'testcontainers';
import { ContainerRuntime } from './container-runtime.ts';

/** Where a server listens, as a test reaches it from the host. */
export interface ToxiproxyEndpoint {
  readonly host: string;
  readonly port: number;
}

/**
 * Toxiproxy in a container, for failure tests: a suite puts a proxy between the code under test and a real
 * dependency, then makes the link slow (`slow`), cuts it (`cut`) and brings it back (`restore`), without touching the
 * server other suites share. The container shares the host network, so it reaches a dependency on its published
 * port and the test reaches each proxy on the loopback interface; every port is picked free when it starts.
 */
export class ToxiproxyServer {
  static readonly IMAGE = 'ghcr.io/shopify/toxiproxy:2.12.0';
  private static readonly HOST = '127.0.0.1';
  private static readonly LATENCY = 'latency';

  private container: StartedTestContainer | undefined;
  private apiPort = 0;

  /** Starts Toxiproxy; resolves once its API answers. */
  async start(): Promise<void> {
    this.apiPort = await ToxiproxyServer.freePort();
    this.container = await new GenericContainer(ToxiproxyServer.IMAGE)
      .withNetworkMode('host')
      .withCommand([
        '-host',
        ToxiproxyServer.HOST,
        '-port',
        String(this.apiPort),
      ])
      .withAutoCleanup(new ContainerRuntime(process.env).autoCleanup())
      .withWaitStrategy(Wait.forLogMessage(/Starting Toxiproxy HTTP server/))
      .start();
  }

  /** Stops Toxiproxy and removes its container. */
  async stop(): Promise<void> {
    await this.container?.stop();
    this.container = undefined;
  }

  /**
   * Opens a proxy to a dependency.
   * @param name Name of the proxy, used by the other methods.
   * @param upstream Where the dependency listens.
   * @returns Where the code under test connects instead.
   */
  async proxy(
    name: string,
    upstream: ToxiproxyEndpoint,
  ): Promise<ToxiproxyEndpoint> {
    const port = await ToxiproxyServer.freePort();
    await this.call('POST', '/proxies', {
      name,
      listen: `${ToxiproxyServer.HOST}:${port}`,
      upstream: `${upstream.host}:${upstream.port}`,
      enabled: true,
    });
    return { host: ToxiproxyServer.HOST, port };
  }

  /**
   * Delays every reply of the dependency.
   * @param name Proxy name.
   * @param latencyMs Delay added to each reply.
   */
  async slow(name: string, latencyMs: number): Promise<void> {
    await this.call('POST', `/proxies/${name}/toxics`, {
      name: ToxiproxyServer.LATENCY,
      type: ToxiproxyServer.LATENCY,
      stream: 'downstream',
      toxicity: 1,
      attributes: { latency: latencyMs, jitter: 0 },
    });
  }

  /**
   * Closes every open connection and refuses new ones, as an outage of the dependency does.
   * @param name Proxy name.
   */
  async cut(name: string): Promise<void> {
    await this.call('POST', `/proxies/${name}`, { enabled: false });
  }

  /** Removes every delay and lets every proxy through again. */
  async restore(): Promise<void> {
    await this.call('POST', '/reset');
  }

  private async call(
    method: string,
    path: string,
    body?: object,
  ): Promise<void> {
    if (this.container === undefined) {
      throw new Error('ToxiproxyServer.start() was not called');
    }
    const response = await fetch(
      `http://${ToxiproxyServer.HOST}:${this.apiPort}${path}`,
      {
        method,
        headers: { 'content-type': 'application/json' },
        ...(body !== undefined && { body: JSON.stringify(body) }),
      },
    );
    if (!response.ok) {
      throw new Error(
        `Toxiproxy ${method} ${path} answered ${response.status}: ${await response.text()}`,
      );
    }
  }

  private static async freePort(): Promise<number> {
    const server = createServer();
    await new Promise<void>((resolve) =>
      server.listen(0, ToxiproxyServer.HOST, resolve),
    );
    const { port } = server.address() as AddressInfo;
    await new Promise<void>((resolve) => server.close(() => resolve()));
    return port;
  }
}
