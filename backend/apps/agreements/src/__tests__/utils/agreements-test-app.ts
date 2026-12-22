import { HttpApplicationSetup } from '@platform/http/nest';
import {
  DispatchOutcome,
  MessageDispatcher,
  OutboxStatus,
} from '@platform/messaging';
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
import { PeersStub } from './doubles/peers-stub.ts';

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
  readonly peers = new PeersStub();
  private readonly app = new ServiceTestApp({
    definition: agreementsService,
    servers: this.servers,
    configurer: new HttpApplicationSetup(),
    identity: this.identity,
    peers: [this.peers],
    peerUrls: () => ({
      notifications: this.peers.baseUrl(),
      files: this.peers.baseUrl(),
    }),
    tenants: {
      [AgreementsTestApp.TENANT_A]: 0,
      [AgreementsTestApp.TENANT_B]: 1,
    },
  });

  /** Starts the databases, identity, the notifications and files stub and agreements. */
  start(): Promise<void> {
    return this.app.start();
  }

  /** Stops agreements, the notifications and files stub, identity and the databases. */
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

  /**
   * Delivers the pending messages of a type in the outbox of the tenant's shard, as their queue would, and removes
   * them from it: the tests run no outbox relay.
   * @param tenantId Tenant whose shard holds the outbox.
   * @param type Message type.
   * @returns The outcome of each delivery.
   */
  async deliverOutbox(
    tenantId: string,
    type: string,
  ): Promise<DispatchOutcome[]> {
    const shard = this.app.shardOf(tenantId);
    const rows = await shard.rows<{ id: string; envelope: unknown }>(
      `SELECT id, envelope FROM outbox WHERE envelope->>'type' = '${type}' AND status = '${OutboxStatus.Pending}' ORDER BY seq`,
    );
    const outcomes: DispatchOutcome[] = [];
    for (const row of rows) {
      const result = await this.get(MessageDispatcher).dispatch(row.envelope, {
        receiveCount: 1,
      });
      outcomes.push(result.outcome);
      await shard.query(`DELETE FROM outbox WHERE id = '${row.id}'`);
    }
    return outcomes;
  }
}
