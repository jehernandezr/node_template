import { randomBytes } from 'node:crypto';
import { Permission } from '@contracts/identity';
import { RebasedLinkFollower } from '@platform/files/test-utils';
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
import { filesService } from '../../files.service.ts';
import { BillingStub } from './doubles/billing-stub.ts';
import { FileStorageKind } from '../../shared/enums/file-storage-kind.enum.ts';

/**
 * Full files over real PostgreSQL and Valkey with the in-memory storage: migrates the catalog and both shards, places
 * a tenant in each shard and serves HTTP on a free port, its served links included. Tokens are signed by
 * `IdentityStub`.
 */
export class FilesTestApp {
  private static readonly ids = new SequentialIdGenerator();
  /** Tenant located on the first shard. */
  static readonly TENANT_A = FilesTestApp.ids.next().toString();
  /** Tenant located on the second shard. */
  static readonly TENANT_B = FilesTestApp.ids.next().toString();
  /** Origin the served links are signed for; the tests rebase it onto the random port. */
  static readonly PUBLIC_BASE_URL = 'http://files.test';

  readonly servers = new ServiceTestServers('files', ['vector']);
  readonly identity = new IdentityStub();
  readonly billing = new BillingStub();
  private readonly app = new ServiceTestApp({
    definition: filesService,
    servers: this.servers,
    configurer: new HttpApplicationSetup(),
    identity: this.identity,
    peers: [this.billing],
    peerUrls: () => ({ billing: this.billing.baseUrl() }),
    tenants: { [FilesTestApp.TENANT_A]: 0, [FilesTestApp.TENANT_B]: 1 },
    environment: () => ({
      FILES_STORAGE: FileStorageKind.Memory,
      FILES_LINK_SECRET: randomBytes(32).toString('base64url'),
      FILES_PUBLIC_BASE_URL: FilesTestApp.PUBLIC_BASE_URL,
    }),
  });

  /** Starts the databases, identity and files. */
  start(): Promise<void> {
    return this.app.start();
  }

  /** Stops files, identity and the databases. */
  stop(): Promise<void> {
    return this.app.stop();
  }

  /**
   * Client of a member with file read and write permissions, unless others are requested.
   * @param member The member, with optional permissions.
   * @returns An HTTP client with the member's bearer token.
   */
  async clientOf(
    member: Partial<StubMember> & { userId: string; tenantId: string },
  ): Promise<HttpTestClient> {
    return this.app.bearer(
      await this.identity.tokenFor({
        permissions: [Permission.FilesRead, Permission.FilesWrite],
        ...member,
      }),
    );
  }

  /** A client of the files internal API. */
  internal(): InternalRpcsClient {
    return this.app.internal();
  }

  /** Follows the served links against the running server, as a browser would. */
  links(): RebasedLinkFollower {
    return new RebasedLinkFollower(
      FilesTestApp.PUBLIC_BASE_URL,
      this.app.baseUrl(),
    );
  }

  /**
   * A provider of the running application.
   * @param token Injection token of the provider.
   * @returns The provider instance.
   */
  get<T>(token: abstract new (...args: never[]) => T): T {
    return this.app.get(token);
  }
}
