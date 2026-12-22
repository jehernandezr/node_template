import { randomBytes } from 'node:crypto';
import { HttpApplicationSetup } from '@platform/http/nest';
import type { HttpTestClient } from '@platform/http/test-utils';
import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import {
  IdentityStub,
  ServiceTestApp,
  ServiceTestServers,
  type StubMember,
} from '@platform/service/test-utils';
import { webhooksService } from '../../webhooks.service.ts';

/**
 * Full webhooks over real PostgreSQL and Valkey: migrates both shards, places a tenant in each shard and serves HTTP on
 * a free port. Tokens are signed by `IdentityStub`.
 */
export class WebhooksTestApp {
  private static readonly ids = new SequentialIdGenerator();
  /** Tenant located on the first shard. */
  static readonly TENANT_A = WebhooksTestApp.ids.next().toString();
  /** Tenant located on the second shard. */
  static readonly TENANT_B = WebhooksTestApp.ids.next().toString();

  readonly servers = new ServiceTestServers('webhooks');
  readonly identity = new IdentityStub();
  private readonly app = new ServiceTestApp({
    definition: webhooksService,
    servers: this.servers,
    configurer: new HttpApplicationSetup(),
    identity: this.identity,
    environment: () => ({
      KEYS_LOCAL_ROOT_KEY: randomBytes(32).toString('base64url'),
    }),
    tenants: {
      [WebhooksTestApp.TENANT_A]: 0,
      [WebhooksTestApp.TENANT_B]: 1,
    },
  });

  /** Starts the databases, identity and webhooks. */
  start(): Promise<void> {
    return this.app.start();
  }

  /** Stops webhooks, identity and the databases. */
  stop(): Promise<void> {
    return this.app.stop();
  }

  /**
   * Client of a member without permissions or features, unless some are requested.
   * @param member The member, with optional permissions and features.
   * @returns An HTTP client with the member's bearer token.
   */
  async clientOf(
    member: Partial<StubMember> & { userId: string; tenantId: string },
  ): Promise<HttpTestClient> {
    return this.app.bearer(
      await this.identity.tokenFor({ permissions: [], ...member }),
    );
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
