import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { HttpApplicationSetup } from '@platform/http/nest';
import { Permission } from '@contracts/identity';
import type { HttpTestClient } from '@platform/http/test-utils';
import {
  IdentityStub,
  InternalRpcsClient,
  ServiceTestApp,
  ServiceTestServers,
  type StubMember,
} from '@platform/service/test-utils';
import { SchedulingMode } from '@platform/scheduling';
import { billingService } from '../../billing.service.ts';
import { SeedPlansUseCase } from '../../modules/plans/application/seed-plans.use-case.ts';
import { FakePaymentOutcome } from '../../shared/enums/fake-payment-outcome.enum.ts';
import { DemoPlanCatalog } from './demo-plan-catalog.ts';
import { FilesStub } from './files-stub.ts';

/**
 * Full billing on real PostgreSQL and Valkey, with the demo plan catalog seeded and tenants placed on both shards. The fake
 * charge provider leaves charges pending: the tests resolve them with `mark-paid` and `mark-failed`, as the provider
 * webhook would. A stub stands in for files, which keeps the archives. No job runs on a timer: the tests run each job when the rows it reads are arranged.
 */
export class BillingTestApp {
  private static readonly ids = new SequentialIdGenerator();
  static readonly TENANT_A = BillingTestApp.ids.next().toString();
  static readonly TENANT_B = BillingTestApp.ids.next().toString();
  static readonly TENANT_C = BillingTestApp.ids.next().toString();
  static readonly TENANT_D = BillingTestApp.ids.next().toString();
  static readonly TENANT_E = BillingTestApp.ids.next().toString();
  static readonly TENANT_F = BillingTestApp.ids.next().toString();
  static readonly TENANT_G = BillingTestApp.ids.next().toString();
  static readonly TENANT_H = BillingTestApp.ids.next().toString();
  static readonly TENANT_I = BillingTestApp.ids.next().toString();
  static readonly TENANT_J = BillingTestApp.ids.next().toString();
  static readonly TRIAL_DAYS = 14;
  static readonly GRACE_DAYS = 7;

  readonly servers = new ServiceTestServers('billing');
  readonly identity = new IdentityStub();
  readonly files = new FilesStub();
  private readonly app = new ServiceTestApp({
    definition: billingService,
    servers: this.servers,
    configurer: new HttpApplicationSetup(),
    identity: this.identity,
    peers: [this.files],
    peerUrls: () => ({ files: this.files.baseUrl() }),
    schedulingMode: SchedulingMode.External,
    tenants: {
      [BillingTestApp.TENANT_A]: 0,
      [BillingTestApp.TENANT_B]: 1,
      [BillingTestApp.TENANT_C]: 0,
      [BillingTestApp.TENANT_D]: 1,
      [BillingTestApp.TENANT_E]: 1,
      [BillingTestApp.TENANT_F]: 0,
      [BillingTestApp.TENANT_G]: 1,
      [BillingTestApp.TENANT_H]: 0,
      [BillingTestApp.TENANT_I]: 1,
      [BillingTestApp.TENANT_J]: 0,
    },
    environment: () => ({
      BILLING_TRIAL_DAYS: String(BillingTestApp.TRIAL_DAYS),
      BILLING_GRACE_DAYS: String(BillingTestApp.GRACE_DAYS),
      BILLING_FAKE_PAYMENT_OUTCOME: FakePaymentOutcome.Pending,
      ...DemoPlanCatalog.environment(),
    }),
  });

  /** Starts the databases, identity, the files stub and billing, and seeds the plan catalog. */
  async start(): Promise<void> {
    await this.app.start();
    await this.get(SeedPlansUseCase).execute();
  }

  /** Stops billing, the files stub, identity and the databases. */
  stop(): Promise<void> {
    return this.app.stop();
  }

  /** The base URL of the billing HTTP server. */
  baseUrl(): string {
    return this.app.baseUrl();
  }

  /** Client of a member with the billing permissions, unless others are requested. */
  async clientOf(
    member: Partial<StubMember> & { userId: string; tenantId: string },
  ): Promise<HttpTestClient> {
    return this.app.bearer(
      await this.identity.tokenFor({
        permissions: [Permission.BillingRead, Permission.BillingWrite],
        ...member,
      }),
    );
  }

  /** A client without credentials. */
  anonymous(): HttpTestClient {
    return this.app.client();
  }

  /** A client of the billing internal API. */
  internal(): InternalRpcsClient {
    return this.app.internal();
  }

  /** Runs a statement on the tenant shard as the superuser: to move dates and inspect rows. */
  rowsOf<T>(tenantId: string, sql: string): Promise<readonly T[]> {
    return this.app.rowsOf<T>(tenantId, sql);
  }

  /** A provider of the running application. */
  get<T>(token: abstract new (...args: never[]) => T): T {
    return this.app.get(token);
  }
}
