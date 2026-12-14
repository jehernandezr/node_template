import { HttpApplicationSetup } from '@platform/http/nest';
import { SagaLogTestServer } from '@apps/sagas/test-utils';
import type { ConfigEnv } from '@platform/config';
import { Clock, IdGenerator } from '@platform/kernel';
import { ViewerAddress, type HttpTestClient } from '@platform/http/test-utils';
import { ShardRouter } from '@platform/sharding';
import {
  InternalRpcsClient,
  ServiceTestApp,
} from '@platform/service/test-utils';
import type { RunningService } from '@platform/service/nest';
import { identityService } from '../../identity.service.ts';
import { MemoryIdentityMailer } from '../../modules/alerts/index.ts';
import { SeedRegionTenantsUseCase } from '../../modules/tenants/index.ts';
import type { IdentityEntry } from './identity-entry.ts';
import { IdentityTestServers } from './servers/identity-test-servers.ts';
import { PeerServicesStub } from './doubles/peer-services-stub.ts';
import { ShardProbe } from './servers/shard-probe.ts';

/**
 * Full identity on real PostgreSQL and Valkey: migrates the catalog and both shards, seeds the region's tenants and
 * serves HTTP on a free port. The services it calls are `peers`. It is shared by the integration tests.
 * CloudFront sits in front: each test client declares its IP in `CloudFront-Viewer-Address`, so the per-IP limit of
 * the public routes is not shared among all tests.
 */
export class IdentityTestApp implements IdentityEntry {
  /** Web origin allowed by the test environment. */
  static readonly WEB_ORIGIN = 'https://app.identity.test';
  static readonly DEFAULT_IP = '198.51.100.1';

  /** The clock of the running identity, for test clients that stamp or derive what they send from the time. */
  readonly clock: Clock = { now: () => this.get(Clock).now() };
  /**
   * The id generator of the running identity. Tests draw their ids from it: the Valkey and the saga log are shared by
   * every suite of the run, so an id must not repeat across suites.
   */
  readonly ids: IdGenerator = { next: () => this.get(IdGenerator).next() };
  readonly peers = new PeerServicesStub();
  private readonly sagaLog = new SagaLogTestServer();
  private readonly servers = new IdentityTestServers();
  private readonly app = new ServiceTestApp({
    definition: identityService,
    servers: this.servers,
    configurer: new HttpApplicationSetup(),
    peers: [this.peers],
    peerUrls: () => this.peers.baseUrls(),
  });

  /** Starts the databases, the saga log, the peer stubs and identity, and seeds the region's tenants. */
  async start(overrides: ConfigEnv = {}): Promise<void> {
    await this.sagaLog.start();
    await this.app.start({ ...this.sagaLog.environment(), ...overrides });
    await this.get(SeedRegionTenantsUseCase).execute();
  }

  /** Stops identity, the peer stubs, the saga log and the databases. */
  async stop(): Promise<void> {
    await this.app.stop();
    await this.sagaLog.stop();
  }

  /** The environment identity started with. */
  env(): ConfigEnv {
    return this.app.environment();
  }

  /** Where the Valkey of the test listens, for a proxy that takes it down. */
  valkeyAddress(): { readonly host: string; readonly port: number } {
    return { host: this.servers.valkey.host, port: this.servers.valkey.port };
  }

  /** The base URL of the identity HTTP server. */
  baseUrl(): string {
    return this.app.baseUrl();
  }

  /** Client without channel headers: the request counts as web. `ip` is the one CloudFront declares. */
  client(ip = IdentityTestApp.DEFAULT_IP): HttpTestClient {
    return this.app.client(ViewerAddress.headers(ip));
  }

  /** Native app client: the session token travels in the body. */
  nativeClient(ip = IdentityTestApp.DEFAULT_IP): HttpTestClient {
    return this.client(ip).withHeaders({ 'X-Session-Transport': 'bearer' });
  }

  /** Signed client for this app's internal API. */
  internal(): InternalRpcsClient {
    return this.app.internal();
  }

  /** What is visible of both shards and the catalog from outside the app. */
  shards(): ShardProbe {
    return new ShardProbe(this.servers, this.get(ShardRouter));
  }

  /** The mailer that keeps identity's email in memory. */
  mailer(): MemoryIdentityMailer {
    return this.get(MemoryIdentityMailer);
  }

  /** A provider of the running application. */
  get<T>(token: abstract new (...args: never[]) => T): T {
    return this.app.get(token);
  }

  /** The running service. */
  service(): RunningService {
    return this.app.service();
  }
}
