import { HttpApplicationSetup } from '@platform/http/nest';
import type { HttpTestClient } from '@platform/http/test-utils';
import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import {
  IdentityStub,
  InternalRpcsClient,
  ServiceTestApp,
  ServiceTestServers,
  type StubMember,
} from '@platform/service/test-utils';
import { agreementsService } from '../../agreements.service.ts';
import { NotificationsStub } from './doubles/notifications-stub.ts';

/**
 * Full agreements over real PostgreSQL and Valkey: migrates the catalog and both shards, places a tenant in each shard
 * and serves HTTP on a free port. Tokens are signed by `IdentityStub`.
 */
export class AgreementsTestApp {
  private static readonly ids = new SequentialIdGenerator();
  /** Tenant located on the first shard. */
  static readonly TENANT_A = AgreementsTestApp.ids.next().toString();
  /** Tenant located on the second shard. */
  static readonly TENANT_B = AgreementsTestApp.ids.next().toString();

  readonly servers = new ServiceTestServers('agreements');
  readonly identity = new IdentityStub();
  readonly notifications = new NotificationsStub();
  private readonly app = new ServiceTestApp({
    definition: agreementsService,
    servers: this.servers,
    configurer: new HttpApplicationSetup(),
    identity: this.identity,
    peers: [this.notifications],
    peerUrls: () => ({ notifications: this.notifications.baseUrl() }),
    tenants: {
      [AgreementsTestApp.TENANT_A]: 0,
      [AgreementsTestApp.TENANT_B]: 1,
    },
  });

  /** Starts the databases, identity, notifications and agreements. */
  start(): Promise<void> {
    return this.app.start();
  }

  /** Stops agreements, notifications, identity and the databases. */
  stop(): Promise<void> {
    return this.app.stop();
  }

  /**
   * Client of a member without permissions, unless some are requested.
   * @param member The member, with optional permissions.
   * @returns An HTTP client with the member's bearer token.
   */
  async clientOf(
    member: Partial<StubMember> & { userId: string; tenantId: string },
  ): Promise<HttpTestClient> {
    return this.app.bearer(
      await this.identity.tokenFor({ permissions: [], ...member }),
    );
  }

  /** A client of the agreements internal API. */
  internal(): InternalRpcsClient {
    return this.app.internal();
  }

  /**
   * A provider of the running service.
   * @param token Its class.
   * @returns The provider.
   */
  get<T>(token: abstract new (...args: never[]) => T): T {
    return this.app.get(token);
  }
}
