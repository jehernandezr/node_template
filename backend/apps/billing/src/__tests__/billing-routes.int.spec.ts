import {
  billingContract,
  BillingErrorCode,
  BillingRoute,
  OpenAccountRpc,
  type InvoicePage,
  type PlanCatalog,
} from '@contracts/billing';
import { Permission } from '@contracts/identity';
import type { RouteDefinition } from '@contracts/platform';
import type { HttpTestClient } from '@platform/http/test-utils';
import {
  ContainerRuntime,
  JobContexts,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { RouteAccessMatrix } from '@platform/service/test-utils';
import { BillingTestApp } from './utils/index.ts';
import { CloseInvoicePeriodsJob } from '../modules/invoices/handlers/close-invoice-periods.job.ts';

const ids = new SequentialIdGenerator();

const OWNER = ids.next().toString();
const ROUTES: readonly RouteDefinition[] = Object.values(
  billingContract.routes,
);
const TENANT = BillingTestApp.TENANT_A;

new ContainerRuntime(process.env).describeIfAvailable(
  'billing routes over HTTP',
  () => {
    jest.setTimeout(300_000);
    const app = new BillingTestApp();
    let owner: HttpTestClient;
    let proPlanId: string;
    let invoiceId: string;

    beforeAll(async () => {
      await app.start();
      owner = await app.clientOf({ userId: OWNER, tenantId: TENANT });
      await app
        .internal()
        .invoke(OpenAccountRpc, { tenantId: TENANT, ownerUserId: OWNER });
      await app.rowsOf(
        TENANT,
        `UPDATE subscriptions SET status = 'active', period_start = '2026-01-01', period_end = '2026-01-31'`,
      );
      await app.get(CloseInvoicePeriodsJob).run(JobContexts.live());
      const plans = (await owner.get('/v1/billing/plans')).body as PlanCatalog;
      proPlanId = String(plans.items.find((plan) => plan.name === 'Pro')?.id);
      const invoices = (await owner.get('/v1/billing/invoices'))
        .body as InvoicePage;
      invoiceId = String(invoices.items[0]?.id);
    });

    afterAll(async () => {
      await app.stop();
    });

    const call = (client: HttpTestClient, route: RouteDefinition) =>
      client.send(route.method, route.path.replace('{invoiceId}', invoiceId), {
        body:
          route.id === BillingRoute.ChangePlan
            ? { planId: proPlanId }
            : undefined,
      });

    new RouteAccessMatrix({
      routes: ROUTES,
      anonymous: () => app.anonymous(),
      memberWith: (userId, permissions) =>
        app.clientOf({
          userId,
          tenantId: TENANT,
          permissions: Object.values(Permission).filter((permission) =>
            permissions.includes(permission),
          ),
        }),
      call,
    }).describe();

    it('answers 404 to the subscription of a tenant without a billing account', async () => {
      const member = await app.clientOf({
        userId: OWNER,
        tenantId: BillingTestApp.TENANT_B,
      });

      const response = await member.get('/v1/billing/subscription');

      expect(response.status).toBe(404);
      expect(response.body).toMatchObject({
        code: BillingErrorCode.SubscriptionNotFound,
      });
    });

    it('answers 404 to an invoice of another tenant', async () => {
      const member = await app.clientOf({
        userId: OWNER,
        tenantId: BillingTestApp.TENANT_B,
      });

      const response = await member.get(`/v1/billing/invoices/${invoiceId}`);

      expect(response.status).toBe(404);
      expect(response.body).toMatchObject({
        code: BillingErrorCode.InvoiceNotFound,
      });
    });
  },
);
