import {
  BillingCommand,
  BillingErrorCode,
  BillingEvent,
  BillingTenantDirectoryRpcs,
  BillingTenantDirectoryDescribeRpc,
  CheckQuotaRpc,
  CloseAccountRpc,
  type Invoice,
  type InvoiceChangePage,
  type InvoicePage,
  InvoiceStatus,
  ListInvoiceChangesRpc,
  MarkInvoiceFailedRpc,
  MarkInvoicePaidRpc,
  ReconcilePaymentsRpc,
  BillingReconciliationRpcs,
  OpenAccountRpc,
  type PlanCatalog,
  type Subscription,
  SubscriptionStatus,
  SummarizeUsageRpc,
  UsageMetric,
  type UsageOverview,
} from '@contracts/billing';
import { RecordClass } from '@contracts/files';
import { Ledger } from '@platform/ledger';
import { IdentityEvent, MembershipChangeKind } from '@contracts/identity';
import {
  TenantPlacementStatus,
  type ReconciliationExceptionList,
} from '@contracts/platform';
import {
  Clock,
  DurationMs,
  IdGenerator,
  JobScheduleKind,
  TransactionManager,
  type CronJobSchedule,
} from '@platform/kernel';
import {
  ContainerRuntime,
  FixedClock,
  JobContexts,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { RequestContextStore, TenantContext } from '@platform/observability';
import {
  DispatchOutcome,
  MessageBus,
  MessageDispatcher,
} from '@platform/messaging';
import { CronExpression, JobRunner } from '@platform/scheduling';
import { EnvelopeBuilder } from '@platform/messaging/test-utils';
import { RpcOutcomeKind } from '@platform/primitives';
import {
  ProvisionedService,
  TenantIsolationCoverage,
} from '@platform/service/test-utils';
import { TenantStatus } from '@platform/sharding';
import { TenantDirectoryRehearsal } from '@platform/tenant-move/test-utils';
import { TenantMoveErrorCode } from '@platform/tenant-move';
import { ArchiveInvoiceMonthsJob } from '../modules/invoices/handlers/archive-invoice-months.job.ts';
import { CloseInvoicePeriodsJob } from '../modules/invoices/handlers/close-invoice-periods.job.ts';
import { InvoiceBooks } from '../modules/invoices/application/invoice-books.ts';
import { IssueInvoiceUseCase } from '../modules/invoices/application/issue-invoice.use-case.ts';
import { SettleInvoiceUseCase } from '../modules/invoices/application/settle-invoice.use-case.ts';
import { RendezvousInvoiceRepository } from '../modules/invoices/__tests__/utils/index.ts';
import { InvoiceRepository } from '../modules/invoices/ports/invoice.repository.ts';
import { SubscriptionsFacade } from '../modules/subscriptions/index.ts';
import { ChangePlanUseCase } from '../modules/subscriptions/application/change-plan.use-case.ts';
import { SubscriptionRepository } from '../modules/subscriptions/ports/subscription.repository.ts';
import { AdvanceDunningJob } from '../modules/subscriptions/handlers/advance-dunning.job.ts';
import { BillingTestApp } from './utils/index.ts';

const ids = new SequentialIdGenerator();
const ID = ids.next().toString();

const OWNER = ids.next().toString();
const TENANT_A = BillingTestApp.TENANT_A;
const TENANT_B = BillingTestApp.TENANT_B;
const TENANT_C = BillingTestApp.TENANT_C;
const TENANT_D = BillingTestApp.TENANT_D;
const TENANT_E = BillingTestApp.TENANT_E;
const TENANT_F = BillingTestApp.TENANT_F;
const TENANT_G = BillingTestApp.TENANT_G;
const TENANT_H = BillingTestApp.TENANT_H;
const TENANT_I = BillingTestApp.TENANT_I;
const TENANT_J = BillingTestApp.TENANT_J;
const MISSING_PLAN = ids.next().toString();
const UNKNOWN_ATTEMPT = ids.next().toString();
const TODAY_UTC = `(now() AT TIME ZONE 'UTC')::date`;

new ContainerRuntime(process.env).describeIfAvailable(
  'billing on two shards',
  () => {
    jest.setTimeout(300_000);
    const app = new BillingTestApp();
    const inTenant = <T>(tenantId: string, fn: () => Promise<T>): Promise<T> =>
      new TenantContext(app.get(RequestContextStore)).run({ tenantId }, fn);

    beforeAll(async () => {
      await app.start();
    });

    afterAll(async () => {
      await app.stop();
    });

    it('gives every table with tenant rows on its shards row security or an exemption', async () => {
      const coverage = new TenantIsolationCoverage();

      for (const shard of app.servers.shards()) {
        await expect(coverage.gaps(shard)).resolves.toEqual([]);
      }
    });

    it('runs no job on a timer, so a scheduled run never races the rows a test arranges', () => {
      expect(app.get(JobRunner).isStarted()).toBe(false);
    });

    const open = (tenantId: string) =>
      app.internal().invoke(OpenAccountRpc, { tenantId, ownerUserId: OWNER });

    const published = (tenantId: string, type: string) =>
      app.rowsOf<{ envelope: { data: Record<string, unknown> } }>(
        tenantId,
        `SELECT envelope FROM outbox WHERE envelope->>'type' = '${type}' AND envelope->>'tenantid' = '${tenantId}' ORDER BY seq`,
      );

    it('opens a trial account in the shard of each tenant once, however many times the saga asks', async () => {
      const first = await open(TENANT_A);
      const again = await open(TENANT_A);
      await open(TENANT_B);

      expect(first).toMatchObject({
        kind: RpcOutcomeKind.Success,
        value: { tenantId: TENANT_A, status: SubscriptionStatus.Trialing },
      });
      expect(again).toEqual(first);
      await expect(
        app.rowsOf(TENANT_A, `SELECT tenant_id FROM subscriptions`),
      ).resolves.toEqual([{ tenant_id: TENANT_A }]);
      await expect(
        app.rowsOf(TENANT_B, `SELECT tenant_id FROM subscriptions`),
      ).resolves.toEqual([{ tenant_id: TENANT_B }]);
      await expect(
        published(TENANT_A, BillingEvent.EntitlementsChanged),
      ).resolves.toHaveLength(1);
    });

    it('lists the seeded plans and moves the trial to another plan without proration', async () => {
      const owner = await app.clientOf({ userId: OWNER, tenantId: TENANT_A });
      const plans = (await owner.get('/v1/billing/plans')).body as PlanCatalog;
      const pro = plans.items.find((plan) => plan.name === 'Pro');

      const changed = await owner.put('/v1/billing/subscription/plan', {
        body: { planId: pro?.id },
      });

      expect(plans.items.map((plan) => plan.name)).toEqual([
        'Inicio',
        'Empresa',
        'Pro',
      ]);
      expect(changed.status).toBe(200);
      expect((changed.body as Subscription).plan.name).toBe('Pro');
      await expect(
        app.rowsOf(TENANT_A, `SELECT proration_minor FROM subscriptions`),
      ).resolves.toEqual([{ proration_minor: '0' }]);
      await expect(
        published(TENANT_A, BillingEvent.SubscriptionChanged),
      ).resolves.toHaveLength(2);
    });

    it('counts a usage batch once by its keys and shows it against the plan limit', async () => {
      const owner = await app.clientOf({ userId: OWNER, tenantId: TENANT_A });
      const windowStart = app.get(Clock).now().toISOString();
      const batch = EnvelopeBuilder.anEnvelope({
        id: ids.next().toString(),
        type: BillingCommand.RecordUsage,
        source: 'tasks',
        tenantid: TENANT_A,
        data: {
          tenantId: TENANT_A,
          records: [
            {
              metric: UsageMetric.ApiCalls,
              quantity: 40,
              windowStart,
              key: `tasks:${TENANT_A}:api_calls:${windowStart}`,
            },
          ],
        },
      });
      const dispatcher = app.get(MessageDispatcher);

      const delivered = await dispatcher.dispatch(batch, { receiveCount: 1 });
      await dispatcher.dispatch(
        { ...batch, id: ids.next().toString() },
        { receiveCount: 1 },
      );
      const usage = (await owner.get('/v1/billing/usage'))
        .body as UsageOverview;
      const quota = await app.internal().invoke(CheckQuotaRpc, {
        tenantId: TENANT_A,
        metric: UsageMetric.ApiCalls,
        requested: 99_961,
      });

      expect(delivered.outcome).toBe(DispatchOutcome.Processed);
      expect(usage.items).toContainEqual({
        metric: UsageMetric.ApiCalls,
        limit: 100_000,
        used: 40,
      });
      expect(quota).toMatchObject({
        value: { limit: 100_000, used: 40, allowed: false },
      });
    });

    it('refuses to move to a plan whose limit the usage of the period already exceeds', async () => {
      const owner = await app.clientOf({ userId: OWNER, tenantId: TENANT_A });
      const windowStart = app.get(Clock).now().toISOString();
      await app.get(MessageDispatcher).dispatch(
        EnvelopeBuilder.anEnvelope({
          id: ids.next().toString(),
          type: BillingCommand.RecordUsage,
          source: 'tasks',
          tenantid: TENANT_A,
          data: {
            tenantId: TENANT_A,
            records: [
              {
                metric: UsageMetric.ApiCalls,
                quantity: 20_000,
                windowStart,
                key: `tasks:${TENANT_A}:api_calls:${windowStart}:burst`,
              },
            ],
          },
        }),
        { receiveCount: 1 },
      );
      const plans = (await owner.get('/v1/billing/plans')).body as PlanCatalog;
      const start = plans.items.find((plan) => plan.name === 'Inicio');

      const refused = await owner.put('/v1/billing/subscription/plan', {
        body: { planId: start?.id },
      });

      expect(refused.status).toBe(409);
      expect(refused.body).toMatchObject({
        code: BillingErrorCode.PlanUsageExceedsLimit,
      });
    });

    it('counts the members identity adds as billable users and stops counting the ones it removes', async () => {
      const owner = await app.clientOf({ userId: OWNER, tenantId: TENANT_B });
      const changedAt = app.get(Clock).now().toISOString();
      const member = (
        id: string,
        userId: string,
        kind = MembershipChangeKind.Added,
      ) =>
        EnvelopeBuilder.anEnvelope({
          id,
          type: IdentityEvent.MembershipChanged,
          source: 'identity',
          tenantid: TENANT_B,
          data: {
            tenantId: TENANT_B,
            userId,
            kind,
            groupIds: [],
            changedAt,
          },
        });
      const dispatcher = app.get(MessageDispatcher);

      await dispatcher.dispatch(member(ids.next().toString(), OWNER), {
        receiveCount: 1,
      });
      await dispatcher.dispatch(member(ids.next().toString(), ID), {
        receiveCount: 1,
      });

      const usage = (await owner.get('/v1/billing/usage'))
        .body as UsageOverview;
      await dispatcher.dispatch(
        member(ids.next().toString(), ID, MembershipChangeKind.Removed),
        { receiveCount: 1 },
      );
      const afterRemoval = (await owner.get('/v1/billing/usage'))
        .body as UsageOverview;

      expect(usage.items).toContainEqual({
        metric: UsageMetric.Users,
        limit: 5,
        used: 2,
      });
      expect(afterRemoval.items).toContainEqual({
        metric: UsageMetric.Users,
        limit: 5,
        used: 1,
      });
    });

    it('makes a plan change wait for a concurrent settlement of the subscription instead of failing it', async () => {
      const owner = await app.clientOf({ userId: OWNER, tenantId: TENANT_B });
      const plans = (await owner.get('/v1/billing/plans')).body as PlanCatalog;
      const pro = String(plans.items.find((plan) => plan.name === 'Pro')?.id);
      let markLocked: () => void = () => undefined;
      const locked = new Promise<void>((resolve) => {
        markLocked = resolve;
      });
      let release: () => void = () => undefined;
      const released = new Promise<void>((resolve) => {
        release = resolve;
      });
      const settlement = inTenant(TENANT_B, () =>
        app.get(TransactionManager).runInTransaction(async () => {
          await app.get(SubscriptionsFacade).lock();
          markLocked();
          await released;
          const subscriptions = app.get(SubscriptionRepository);
          const subscription = await subscriptions.find();
          if (subscription !== null) {
            await subscriptions.update(subscription);
          }
        }),
      );
      await locked;

      const change = inTenant(TENANT_B, () =>
        app.get(ChangePlanUseCase).execute(TENANT_B, pro),
      );
      await new Promise((resolve) => setTimeout(resolve, 500));
      release();
      await settlement;

      await expect(change).resolves.toMatchObject({ plan: { id: pro } });
      await expect(
        app.rowsOf(TENANT_B, `SELECT plan_id FROM subscriptions`),
      ).resolves.toEqual([{ plan_id: pro }]);
    });

    it('ends the trial, invoices the next period, falls past due, is suspended after the grace days and comes back once every failed invoice is paid', async () => {
      const owner = await app.clientOf({ userId: OWNER, tenantId: TENANT_A });
      const closing = app.get(CloseInvoicePeriodsJob);
      await app.rowsOf(
        TENANT_A,
        `UPDATE subscriptions SET period_start = '2026-01-01', period_end = '2026-01-14'`,
      );

      await closing.run(JobContexts.live());
      const afterTrial = (await owner.get('/v1/billing/subscription'))
        .body as Subscription;
      await closing.run(JobContexts.live());
      const [summary] = (
        (await owner.get('/v1/billing/invoices')).body as InvoicePage
      ).items;
      const invoice = (
        await owner.get(`/v1/billing/invoices/${String(summary?.id)}`)
      ).body as Invoice;

      expect(afterTrial).toMatchObject({
        status: SubscriptionStatus.Active,
        period: { start: '2026-01-15', end: '2026-02-14' },
      });
      expect(invoice).toMatchObject({
        number: 'FAC-000001',
        period: { start: '2026-01-15', end: '2026-02-14' },
        status: InvoiceStatus.Issued,
        total: { amountMinor: 189_000, currency: 'COP' },
      });

      const failed = await app.internal().invoke(MarkInvoiceFailedRpc, {
        tenantId: TENANT_A,
        invoiceId: invoice.id,
        failedAt: app.get(Clock).now().toISOString(),
      });
      const next = await inTenant(TENANT_A, () =>
        app
          .get(IssueInvoiceUseCase)
          .execute(TENANT_A, app.get(Clock).now().toISOString().slice(0, 10)),
      );
      await app.internal().invoke(MarkInvoiceFailedRpc, {
        tenantId: TENANT_A,
        invoiceId: String(next?.id),
        failedAt: app.get(Clock).now().toISOString(),
      });
      await app.rowsOf(
        TENANT_A,
        `UPDATE subscriptions SET past_due_since = now() - interval '${BillingTestApp.GRACE_DAYS + 1} days'`,
      );
      await open(TENANT_D);
      await app.rowsOf(
        TENANT_D,
        `UPDATE subscriptions SET status = '${SubscriptionStatus.PastDue}', plan_id = '${MISSING_PLAN}', past_due_since = now() - interval '${BillingTestApp.GRACE_DAYS + 1} days' WHERE tenant_id = '${TENANT_D}'`,
      );
      await expect(app.get(AdvanceDunningJob).run()).resolves.toBeUndefined();
      const suspended = (await owner.get('/v1/billing/subscription'))
        .body as Subscription;
      const plans = (await owner.get('/v1/billing/plans')).body as PlanCatalog;
      const refused = await owner.put('/v1/billing/subscription/plan', {
        body: { planId: plans.items[0]?.id },
      });

      expect(failed).toMatchObject({ value: { status: InvoiceStatus.Failed } });
      expect(suspended.status).toBe(SubscriptionStatus.Suspended);
      await expect(
        app.rowsOf(
          TENANT_D,
          `SELECT status FROM subscriptions WHERE tenant_id = '${TENANT_D}'`,
        ),
      ).resolves.toEqual([{ status: SubscriptionStatus.PastDue }]);
      await expect(
        published(TENANT_A, BillingEvent.SubscriptionSuspended),
      ).resolves.toHaveLength(1);
      expect(refused.status).toBe(409);
      expect(refused.body).toMatchObject({
        code: BillingErrorCode.SubscriptionNotChangeable,
      });

      const paid = await app.internal().invoke(MarkInvoicePaidRpc, {
        tenantId: TENANT_A,
        invoiceId: invoice.id,
        paidAt: app.get(Clock).now().toISOString(),
        reference: 'gateway-7781',
        amount: invoice.total,
      });
      const stillOwing = (await owner.get('/v1/billing/subscription'))
        .body as Subscription;
      await app.internal().invoke(MarkInvoicePaidRpc, {
        tenantId: TENANT_A,
        invoiceId: String(next?.id),
        paidAt: app.get(Clock).now().toISOString(),
        reference: 'gateway-7782',
        amount: {
          amountMinor: Number(next?.totalMinor),
          currency: String(next?.currency),
        },
      });
      const reactivated = (await owner.get('/v1/billing/subscription'))
        .body as Subscription;

      expect(paid).toMatchObject({ value: { status: InvoiceStatus.Paid } });
      expect(stillOwing.status).toBe(SubscriptionStatus.Suspended);
      expect(reactivated.status).toBe(SubscriptionStatus.Active);
      const [entitlements] = (
        await published(TENANT_A, BillingEvent.EntitlementsChanged)
      ).slice(-1);
      expect(entitlements?.envelope.data['features']).not.toEqual([]);
      await expect(
        published(TENANT_A, BillingEvent.SubscriptionReactivated),
      ).resolves.toHaveLength(1);
    });

    describe('a plan change in the middle of a period', () => {
      const changePlanMidPeriod = async (planName: string) => {
        const owner = await app.clientOf({
          userId: OWNER,
          tenantId: TENANT_C,
        });
        const plans = (await owner.get('/v1/billing/plans'))
          .body as PlanCatalog;
        await app.rowsOf(
          TENANT_C,
          `UPDATE subscriptions SET period_start = ${TODAY_UTC} - 20, period_end = ${TODAY_UTC} + 9`,
        );
        const changed = await owner.put('/v1/billing/subscription/plan', {
          body: {
            planId: plans.items.find((plan) => plan.name === planName)?.id,
          },
        });
        expect(changed.status).toBe(200);
        await app.rowsOf(
          TENANT_C,
          `UPDATE subscriptions SET period_start = period_start - 30, period_end = period_end - 30`,
        );
      };
      const invoiceTotals = () =>
        app.rowsOf<{ total_minor: string }>(
          TENANT_C,
          `SELECT total_minor FROM invoices WHERE tenant_id = '${TENANT_C}' ORDER BY number`,
        );

      beforeAll(async () => {
        await open(TENANT_C);
        await app.rowsOf(
          TENANT_C,
          `UPDATE subscriptions SET period_start = ${TODAY_UTC} - 40, period_end = ${TODAY_UTC} - 30`,
        );
        await app.get(CloseInvoicePeriodsJob).run(JobContexts.live());
      });

      it('charges the starting plan for the period plus the rest of the period at the price difference of an upgrade', async () => {
        await changePlanMidPeriod('Pro');

        await app.get(CloseInvoicePeriodsJob).run(JobContexts.live());

        await expect(invoiceTotals()).resolves.toEqual([
          { total_minor: String(49_900 + 46_367) },
        ]);
      });

      it('charges the upgraded plan for the next period less the credit of a downgrade', async () => {
        await changePlanMidPeriod('Inicio');

        await app.get(CloseInvoicePeriodsJob).run(JobContexts.live());

        await expect(invoiceTotals()).resolves.toEqual([
          { total_minor: String(49_900 + 46_367) },
          { total_minor: String(189_000 - 46_366) },
        ]);
      });

      it('charges an invoice that was issued but never charged, and only once', async () => {
        await app.rowsOf(
          TENANT_C,
          `UPDATE subscriptions SET period_start = ${TODAY_UTC} - 40, period_end = ${TODAY_UTC} - 10`,
        );
        const uncharged = await inTenant(TENANT_C, () =>
          app
            .get(IssueInvoiceUseCase)
            .execute(TENANT_C, app.get(Clock).now().toISOString().slice(0, 10)),
        );
        const attemptsOf = () =>
          app.rowsOf<{ count: string }>(
            TENANT_C,
            `SELECT count(*) FROM payment_attempts WHERE invoice_id = '${String(uncharged?.id)}'`,
          );
        const attemptsBefore = await attemptsOf();

        await app.get(CloseInvoicePeriodsJob).run(JobContexts.live());
        await app.get(CloseInvoicePeriodsJob).run(JobContexts.live());

        expect(attemptsBefore).toEqual([{ count: '0' }]);
        await expect(attemptsOf()).resolves.toEqual([{ count: '1' }]);
        await expect(
          app.rowsOf(
            TENANT_C,
            `SELECT invoice_id FROM payment_attempts WHERE tenant_id = '${TENANT_C}' GROUP BY invoice_id HAVING count(*) > 1`,
          ),
        ).resolves.toEqual([]);
      });
    });

    describe('collecting without charging twice or charging what was not used', () => {
      const today = () => app.get(Clock).now().toISOString().slice(0, 10);
      const issueOverdue = (tenantId: string, daysAgo: number) =>
        app.rowsOf(
          tenantId,
          `UPDATE subscriptions SET status = '${SubscriptionStatus.Active}', period_start = ${TODAY_UTC} - ${daysAgo}, period_end = ${TODAY_UTC} - ${daysAgo - 29}`,
        );
      const attemptsOf = (tenantId: string, invoiceId: string) =>
        app.rowsOf<{
          attempt: number;
          status: string;
          reference: string | null;
          reason: string | null;
        }>(
          tenantId,
          `SELECT attempt, status, reference, reason FROM payment_attempts WHERE invoice_id = '${invoiceId}' ORDER BY attempt`,
        );
      const statusOf = async (tenantId: string) =>
        (
          await app.rowsOf<{ status: string }>(
            tenantId,
            `SELECT status FROM subscriptions WHERE tenant_id = '${tenantId}'`,
          )
        )[0]?.status;

      it('closes periods within the hour of a restart, whatever the time of the restart', () => {
        const restart = new Date(
          new FixedClock().now().getTime() +
            13 * DurationMs.Hour +
            47 * DurationMs.Minute,
        );
        const schedule = app.get(CloseInvoicePeriodsJob).schedule;

        expect(schedule).toMatchObject({ kind: JobScheduleKind.Cron });
        const next = CronExpression.parse(
          (schedule as CronJobSchedule).expression,
        ).nextAfter(restart);
        expect(next.getTime() - restart.getTime()).toBeLessThanOrEqual(
          DurationMs.Hour,
        );
      });

      it('stops collecting once its run is past the deadline, so another replica can take over', async () => {
        await open(TENANT_F);
        await issueOverdue(TENANT_F, 40);
        const issued = await inTenant(TENANT_F, () =>
          app.get(IssueInvoiceUseCase).execute(TENANT_F, today()),
        );

        await expect(
          app.get(CloseInvoicePeriodsJob).run(JobContexts.aborted()),
        ).rejects.toMatchObject({ name: 'AbortError' });

        await expect(attemptsOf(TENANT_F, String(issued?.id))).resolves.toEqual(
          [],
        );
      });

      it('charges an invoice once when two replicas collect it at the same time', async () => {
        const [invoice] = await app.rowsOf<{ id: string }>(
          TENANT_F,
          `SELECT id FROM invoices WHERE tenant_id = '${TENANT_F}' AND status = '${InvoiceStatus.Issued}'`,
        );

        await Promise.all([
          app.get(CloseInvoicePeriodsJob).run(JobContexts.live('replica-a')),
          app.get(CloseInvoicePeriodsJob).run(JobContexts.live('replica-b')),
        ]);

        await expect(
          attemptsOf(TENANT_F, String(invoice?.id)),
        ).resolves.toHaveLength(1);
      });

      it('keeps the reason of a decline and charges the invoice again when its retry is due', async () => {
        const [invoice] = await app.rowsOf<{ id: string }>(
          TENANT_F,
          `SELECT id FROM invoices WHERE tenant_id = '${TENANT_F}' AND status = '${InvoiceStatus.Issued}'`,
        );
        await app.internal().invoke(MarkInvoiceFailedRpc, {
          tenantId: TENANT_F,
          invoiceId: String(invoice?.id),
          failedAt: app.get(Clock).now().toISOString(),
          reason: 'insufficient_funds',
        });
        await app.get(CloseInvoicePeriodsJob).run(JobContexts.live());
        const beforeRetry = await attemptsOf(TENANT_F, String(invoice?.id));
        await app.rowsOf(
          TENANT_F,
          `UPDATE invoices SET next_collection_at = now() - interval '1 minute' WHERE id = '${String(invoice?.id)}'`,
        );

        await app.get(CloseInvoicePeriodsJob).run(JobContexts.live());

        expect(beforeRetry).toEqual([
          {
            attempt: 1,
            status: 'declined',
            reference: null,
            reason: 'insufficient_funds',
          },
        ]);
        await expect(
          attemptsOf(TENANT_F, String(invoice?.id)),
        ).resolves.toMatchObject([
          { attempt: 1, status: 'declined' },
          { attempt: 2, status: 'pending' },
        ]);
      });

      it('refuses a payment for an amount other than the total and keeps the reference of each charge once', async () => {
        await open(TENANT_G);
        await issueOverdue(TENANT_G, 40);
        const issued = await inTenant(TENANT_G, () =>
          app.get(IssueInvoiceUseCase).execute(TENANT_G, today()),
        );
        const paid = {
          tenantId: TENANT_G,
          invoiceId: String(issued?.id),
          paidAt: app.get(Clock).now().toISOString(),
          reference: 'gateway-9001',
        };

        const short = await app.internal().invoke(MarkInvoicePaidRpc, {
          ...paid,
          amount: {
            amountMinor: Number(issued?.totalMinor) - 1,
            currency: String(issued?.currency),
          },
        });
        const total = {
          amountMinor: Number(issued?.totalMinor),
          currency: String(issued?.currency),
        };
        const exact = await app.internal().invoke(MarkInvoicePaidRpc, {
          ...paid,
          amount: total,
        });
        await app.internal().invoke(MarkInvoicePaidRpc, {
          ...paid,
          reference: 'gateway-9002',
          amount: total,
        });
        await app.internal().invoke(MarkInvoicePaidRpc, {
          ...paid,
          amount: total,
        });

        expect(short).toMatchObject({
          kind: RpcOutcomeKind.BusinessError,
          code: BillingErrorCode.InvoiceAmountMismatch,
        });
        expect(exact).toMatchObject({ value: { status: InvoiceStatus.Paid } });
        await expect(attemptsOf(TENANT_G, String(issued?.id))).resolves.toEqual(
          [
            {
              attempt: 1,
              status: 'approved',
              reference: 'gateway-9001',
              reason: null,
            },
            {
              attempt: 2,
              status: 'approved',
              reference: 'gateway-9002',
              reason: null,
            },
          ],
        );
      });

      it('reconciles the settlement report against the paid invoices and lets an operator resolve what stays unmatched', async () => {
        await open(TENANT_I);
        await issueOverdue(TENANT_I, 40);
        const issued = await inTenant(TENANT_I, () =>
          app.get(IssueInvoiceUseCase).execute(TENANT_I, today()),
        );
        const now = app.get(Clock).now();
        const total = {
          amountMinor: Number(issued?.totalMinor),
          currency: String(issued?.currency),
        };
        await app.internal().invoke(MarkInvoicePaidRpc, {
          tenantId: TENANT_I,
          invoiceId: String(issued?.id),
          paidAt: now.toISOString(),
          reference: 'gateway-7001',
          amount: total,
        });
        const window = {
          from: new Date(now.getTime() - DurationMs.Day).toISOString(),
          to: new Date(now.getTime() + DurationMs.Day).toISOString(),
        };

        const result = await app.internal().invoke(ReconcilePaymentsRpc, {
          tenantId: TENANT_I,
          run: 'gateway-2026-12',
          ...window,
          lines: [
            {
              lineId: 'line-1',
              amount: total,
              settledAt: now.toISOString(),
              reference: String(issued?.number),
            },
            {
              lineId: 'line-2',
              amount: { ...total, amountMinor: 1_000 },
              settledAt: now.toISOString(),
              reference: null,
            },
          ],
        });
        const listed = await app
          .internal()
          .invoke(BillingReconciliationRpcs.reconciliationExceptionsList, {});
        const exception =
          listed.kind === RpcOutcomeKind.Success
            ? (listed.value as ReconciliationExceptionList).exceptions.find(
                (open) => open.run === `${TENANT_I}/gateway-2026-12`,
              )
            : undefined;
        const resolved = await app
          .internal()
          .invoke(BillingReconciliationRpcs.reconciliationExceptionResolve, {
            exceptionId: String(exception?.exceptionId),
            resolvedBy: 'operator-1',
            resolution: 'Refund of a charge made outside billing.',
          });

        expect(result).toMatchObject({
          value: {
            matched: 1,
            unmatchedInvoices: 0,
            unmatchedLines: 1,
            opened: 1,
            closed: 0,
          },
        });
        expect(exception).toMatchObject({
          movementId: 'line-2',
          side: 'external',
          state: 'open',
        });
        expect(resolved).toMatchObject({ value: { changed: true } });
        const trial = await inTenant(TENANT_I, () =>
          app.get(Ledger).trialBalance(today()),
        );
        expect(
          Object.fromEntries(
            trial.map((row) => [row.accountCode, row.balanceMinor]),
          ),
        ).toEqual({
          [`111005.${total.currency}`]: total.amountMinor,
          [`130505.${total.currency}`]: 0,
          [`4155.${total.currency}`]: total.amountMinor,
        });
      });

      it('archives the invoices of a closed month once, under the lock of an accounting support', async () => {
        await open(TENANT_J);
        await issueOverdue(TENANT_J, 40);
        const issued = await inTenant(TENANT_J, () =>
          app.get(IssueInvoiceUseCase).execute(TENANT_J, today()),
        );
        await app.rowsOf(
          TENANT_J,
          `UPDATE invoices SET issued_at = issued_at - interval '70 days' WHERE tenant_id = '${TENANT_J}'`,
        );

        await app.get(ArchiveInvoiceMonthsJob).run(JobContexts.live());
        await app.get(ArchiveInvoiceMonthsJob).run(JobContexts.live());

        const stored = [...app.files.documents.entries()].filter(
          ([, document]) => document.tenantId === TENANT_J,
        );
        const [fileId, document] = stored[0] ?? [];
        const content = JSON.parse(
          Buffer.from(String(document?.contentBase64), 'base64').toString(
            'utf8',
          ),
        ) as { invoices: { id: string }[] };
        expect(stored).toHaveLength(1);
        expect(document).toMatchObject({
          recordClass: RecordClass.AccountingSupport,
          contentType: 'application/json',
          createdBy: { userId: TENANT_J, homeTenantId: TENANT_J },
        });
        expect(content.invoices.map((invoice) => invoice.id)).toEqual([
          issued?.id,
        ]);
        await expect(
          app.rowsOf(
            TENANT_J,
            `SELECT archived_file_id FROM invoices WHERE tenant_id = '${TENANT_J}'`,
          ),
        ).resolves.toEqual([{ archived_file_id: fileId }]);
      });

      it('reactivates a suspended tenant when its failed invoices are paid at the same time', async () => {
        await open(TENANT_E);
        await issueOverdue(TENANT_E, 100);
        const issue = () =>
          inTenant(TENANT_E, () =>
            app.get(IssueInvoiceUseCase).execute(TENANT_E, today()),
          );
        const owed = [await issue(), await issue(), await issue()];
        await Promise.all(
          owed.map((invoice) =>
            app.internal().invoke(MarkInvoiceFailedRpc, {
              tenantId: TENANT_E,
              invoiceId: String(invoice?.id),
              failedAt: app.get(Clock).now().toISOString(),
            }),
          ),
        );
        await app.rowsOf(
          TENANT_E,
          `UPDATE subscriptions SET status = '${SubscriptionStatus.Suspended}'`,
        );

        await Promise.all(
          owed.map((invoice) =>
            app.internal().invoke(MarkInvoicePaidRpc, {
              tenantId: TENANT_E,
              invoiceId: String(invoice?.id),
              paidAt: app.get(Clock).now().toISOString(),
              reference: `gateway-${String(invoice?.number)}`,
              amount: {
                amountMinor: Number(invoice?.totalMinor),
                currency: String(invoice?.currency),
              },
            }),
          ),
        );

        await expect(statusOf(TENANT_E)).resolves.toBe(
          SubscriptionStatus.Active,
        );
      });

      it('lets two concurrent payments of a suspended tenant read its failed invoices one at a time, so the last one reactivates it', async () => {
        await issueOverdue(TENANT_E, 100);
        const issue = () =>
          inTenant(TENANT_E, () =>
            app.get(IssueInvoiceUseCase).execute(TENANT_E, today()),
          );
        const owed = [await issue(), await issue()];
        for (const invoice of owed) {
          await app.internal().invoke(MarkInvoiceFailedRpc, {
            tenantId: TENANT_E,
            invoiceId: String(invoice?.id),
            failedAt: app.get(Clock).now().toISOString(),
          });
        }
        await app.rowsOf(
          TENANT_E,
          `UPDATE subscriptions SET status = '${SubscriptionStatus.Suspended}'`,
        );
        const rendezvous = new RendezvousInvoiceRepository(
          app.get(InvoiceRepository),
          2,
          1_000,
        );
        const settle = new SettleInvoiceUseCase(
          rendezvous,
          app.get(SubscriptionsFacade),
          app.get(MessageBus),
          app.get(InvoiceBooks),
          app.get(TransactionManager),
        );

        await Promise.all(
          owed.map((invoice) =>
            inTenant(TENANT_E, () =>
              settle.paid(TENANT_E, String(invoice?.id), app.get(Clock).now()),
            ),
          ),
        );

        expect(rendezvous.mostAtOnce).toBe(1);
        await expect(statusOf(TENANT_E)).resolves.toBe(
          SubscriptionStatus.Active,
        );
      });

      it('starts a new period on the day a tenant pays its way out of months of suspension, so those months are never invoiced', async () => {
        await issueOverdue(TENANT_G, 40);
        const owed = await inTenant(TENANT_G, () =>
          app.get(IssueInvoiceUseCase).execute(TENANT_G, today()),
        );
        await app.internal().invoke(MarkInvoiceFailedRpc, {
          tenantId: TENANT_G,
          invoiceId: String(owed?.id),
          failedAt: app.get(Clock).now().toISOString(),
        });
        await app.rowsOf(
          TENANT_G,
          `UPDATE subscriptions SET status = '${SubscriptionStatus.Suspended}', period_start = ${TODAY_UTC} - 200, period_end = ${TODAY_UTC} - 170`,
        );
        const invoicesBefore = await app.rowsOf(
          TENANT_G,
          `SELECT id FROM invoices WHERE tenant_id = '${TENANT_G}'`,
        );

        await app.internal().invoke(MarkInvoicePaidRpc, {
          tenantId: TENANT_G,
          invoiceId: String(owed?.id),
          paidAt: app.get(Clock).now().toISOString(),
          reference: 'gateway-late',
          amount: {
            amountMinor: Number(owed?.totalMinor),
            currency: String(owed?.currency),
          },
        });
        await app.get(CloseInvoicePeriodsJob).run(JobContexts.live());

        await expect(
          app.rowsOf(
            TENANT_G,
            `SELECT status, period_start::text AS start FROM subscriptions WHERE tenant_id = '${TENANT_G}'`,
          ),
        ).resolves.toEqual([
          { status: SubscriptionStatus.Active, start: today() },
        ]);
        await expect(
          app.rowsOf(
            TENANT_G,
            `SELECT id FROM invoices WHERE tenant_id = '${TENANT_G}'`,
          ),
        ).resolves.toHaveLength(invoicesBefore.length);
      });

      describe('a notice of the provider about an attempt it already reported', () => {
        const issueToH = async () => {
          await issueOverdue(TENANT_H, 40);
          return inTenant(TENANT_H, () =>
            app.get(IssueInvoiceUseCase).execute(TENANT_H, today()),
          );
        };
        const failuresOf = (invoiceId: string) =>
          app.rowsOf<{ failed_attempts: number }>(
            TENANT_H,
            `SELECT failed_attempts FROM invoices WHERE id = '${invoiceId}'`,
          );
        const attemptIdOf = async (invoiceId: string, attempt: number) =>
          String(
            (
              await app.rowsOf<{ id: string }>(
                TENANT_H,
                `SELECT id FROM payment_attempts WHERE invoice_id = '${invoiceId}' AND attempt = ${String(attempt)}`,
              )
            )[0]?.id,
          );

        beforeAll(async () => {
          await open(TENANT_H);
        });

        it('counts a decline the provider reports twice once, so it does not use up a retry', async () => {
          const invoice = await issueToH();
          const notice = {
            tenantId: TENANT_H,
            invoiceId: String(invoice?.id),
            failedAt: app.get(Clock).now().toISOString(),
            reason: 'insufficient_funds',
          };

          await app.internal().invoke(MarkInvoiceFailedRpc, notice);
          await app.internal().invoke(MarkInvoiceFailedRpc, notice);

          await expect(failuresOf(String(invoice?.id))).resolves.toEqual([
            { failed_attempts: 1 },
          ]);
          await expect(
            attemptsOf(TENANT_H, String(invoice?.id)),
          ).resolves.toEqual([
            {
              attempt: 1,
              status: 'declined',
              reference: null,
              reason: 'insufficient_funds',
            },
          ]);
        });

        it('counts a decline the job already recorded once when the webhook reports it later', async () => {
          const invoice = await issueToH();
          const invoiceId = String(invoice?.id);
          await app.get(CloseInvoicePeriodsJob).run(JobContexts.live());
          await app.rowsOf(
            TENANT_H,
            `UPDATE payment_attempts SET status = 'declined', reason = 'card_declined' WHERE invoice_id = '${invoiceId}'`,
          );
          await inTenant(TENANT_H, () =>
            app
              .get(SettleInvoiceUseCase)
              .failed(TENANT_H, invoiceId, app.get(Clock).now(), 1),
          );

          await app.internal().invoke(MarkInvoiceFailedRpc, {
            tenantId: TENANT_H,
            invoiceId,
            failedAt: app.get(Clock).now().toISOString(),
            reason: 'card_declined',
          });

          await expect(failuresOf(invoiceId)).resolves.toEqual([
            { failed_attempts: 1 },
          ]);
          await expect(attemptsOf(TENANT_H, invoiceId)).resolves.toMatchObject([
            { attempt: 1, status: 'declined' },
          ]);
        });

        it('applies a late notice to the attempt it names and leaves the retry in flight to its own notice', async () => {
          const invoice = await issueToH();
          const invoiceId = String(invoice?.id);
          await app.internal().invoke(MarkInvoiceFailedRpc, {
            tenantId: TENANT_H,
            invoiceId,
            failedAt: app.get(Clock).now().toISOString(),
          });
          await app.rowsOf(
            TENANT_H,
            `UPDATE invoices SET next_collection_at = now() - interval '1 minute' WHERE id = '${invoiceId}'`,
          );
          await app.get(CloseInvoicePeriodsJob).run(JobContexts.live());

          const late = await app.internal().invoke(MarkInvoiceFailedRpc, {
            tenantId: TENANT_H,
            invoiceId,
            failedAt: app.get(Clock).now().toISOString(),
            attemptId: await attemptIdOf(invoiceId, 1),
          });
          const failuresAfterLate = await failuresOf(invoiceId);
          const paid = await app.internal().invoke(MarkInvoicePaidRpc, {
            tenantId: TENANT_H,
            invoiceId,
            attemptId: await attemptIdOf(invoiceId, 2),
            paidAt: app.get(Clock).now().toISOString(),
            reference: 'gateway-retry',
            amount: {
              amountMinor: Number(invoice?.totalMinor),
              currency: String(invoice?.currency),
            },
          });

          expect(late).toMatchObject({
            value: { status: InvoiceStatus.Failed },
          });
          expect(failuresAfterLate).toEqual([{ failed_attempts: 1 }]);
          expect(paid).toMatchObject({ value: { status: InvoiceStatus.Paid } });
          await expect(attemptsOf(TENANT_H, invoiceId)).resolves.toEqual([
            { attempt: 1, status: 'declined', reference: null, reason: null },
            {
              attempt: 2,
              status: 'approved',
              reference: 'gateway-retry',
              reason: null,
            },
          ]);
        });

        it('refuses a late approval of a declined attempt and leaves the retry the job reserved to its own notice', async () => {
          const invoice = await issueToH();
          const invoiceId = String(invoice?.id);
          await app.internal().invoke(MarkInvoiceFailedRpc, {
            tenantId: TENANT_H,
            invoiceId,
            failedAt: app.get(Clock).now().toISOString(),
          });
          await app.rowsOf(
            TENANT_H,
            `UPDATE invoices SET next_collection_at = now() - interval '1 minute' WHERE id = '${invoiceId}'`,
          );
          await app.get(CloseInvoicePeriodsJob).run(JobContexts.live());
          await app.rowsOf(
            TENANT_H,
            `UPDATE payment_attempts SET status = 'requested' WHERE invoice_id = '${invoiceId}' AND attempt = 2`,
          );

          const refused = await app.internal().invoke(MarkInvoicePaidRpc, {
            tenantId: TENANT_H,
            invoiceId,
            attemptId: await attemptIdOf(invoiceId, 1),
            paidAt: app.get(Clock).now().toISOString(),
            reference: 'ref-of-first',
            amount: {
              amountMinor: Number(invoice?.totalMinor),
              currency: String(invoice?.currency),
            },
          });

          expect(refused).toMatchObject({
            code: BillingErrorCode.InvoiceInvalidState,
          });
          await expect(attemptsOf(TENANT_H, invoiceId)).resolves.toEqual([
            { attempt: 1, status: 'declined', reference: null, reason: null },
            { attempt: 2, status: 'requested', reference: null, reason: null },
          ]);
          await expect(
            app.rowsOf<{ status: string }>(
              TENANT_H,
              `SELECT status FROM invoices WHERE id = '${invoiceId}'`,
            ),
          ).resolves.toEqual([{ status: InvoiceStatus.Failed }]);
        });

        it('refuses a notice about an attempt that is not one of the invoice', async () => {
          const invoice = await issueToH();

          const refused = await app.internal().invoke(MarkInvoiceFailedRpc, {
            tenantId: TENANT_H,
            invoiceId: String(invoice?.id),
            failedAt: app.get(Clock).now().toISOString(),
            attemptId: UNKNOWN_ATTEMPT,
          });

          expect(refused).toMatchObject({
            code: BillingErrorCode.InvoiceNotFound,
          });
          await expect(
            attemptsOf(TENANT_H, String(invoice?.id)),
          ).resolves.toEqual([]);
        });
      });
    });

    it('pages the invoices of a tenant, newest first, for the services that keep a copy', async () => {
      const pageOf = async (after?: string): Promise<InvoiceChangePage> => {
        const outcome = await app.internal().invoke(ListInvoiceChangesRpc, {
          tenantId: TENANT_A,
          limit: 1,
          ...(after === undefined ? {} : { after }),
        });
        expect(outcome.kind).toBe(RpcOutcomeKind.Success);
        return outcome.kind === RpcOutcomeKind.Success
          ? (outcome.value as InvoiceChangePage)
          : { items: [], nextCursor: null };
      };

      const first = await pageOf();
      const second = await pageOf(first.nextCursor ?? undefined);
      const [newest] = first.items;
      const [older] = second.items;

      expect(first.nextCursor).toEqual(expect.any(String));
      expect(newest).toMatchObject({ issuedAt: expect.any(String) });
      expect(String(older?.id) < String(newest?.id)).toBe(true);
    });

    it('refuses to close an account that was already invoiced and closes one that was not', async () => {
      const invoiced = await app
        .internal()
        .invoke(CloseAccountRpc, { tenantId: TENANT_A });
      const fresh = await app
        .internal()
        .invoke(CloseAccountRpc, { tenantId: TENANT_B });

      expect(invoiced).toMatchObject({
        kind: RpcOutcomeKind.BusinessError,
        code: BillingErrorCode.InvoiceInvalidState,
      });
      expect(fresh).toMatchObject({ kind: RpcOutcomeKind.Success });
      await expect(
        app.rowsOf(
          TENANT_B,
          `SELECT 1 FROM subscriptions WHERE tenant_id = '${TENANT_B}'`,
        ),
      ).resolves.toEqual([]);
    });

    it('places a tenant onboarded by identity in the shard of its group once and takes it out when the onboarding is undone', async () => {
      const rehearsal = new TenantDirectoryRehearsal(
        BillingTenantDirectoryRpcs,
        app.internal(),
        app.servers,
        app.get(IdGenerator),
      );

      const report = await rehearsal.rehearse();

      expect(report.placements).toEqual([
        { kind: RpcOutcomeKind.Success, value: { tenantId: report.tenantId } },
        { kind: RpcOutcomeKind.Success, value: { tenantId: report.tenantId } },
      ]);
      expect(report.placedRows).toEqual([
        {
          region: ProvisionedService.REGION,
          shard_group: [rehearsal.expectedShard()],
          status: TenantStatus.Active,
        },
      ]);
      expect(report.removals).toEqual([
        { kind: RpcOutcomeKind.Success, value: { tenantId: report.tenantId } },
        { kind: RpcOutcomeKind.Success, value: { tenantId: report.tenantId } },
      ]);
      expect(report.rowsAfterRemoval).toEqual([]);
      expect(report.unknownGroup).toMatchObject({
        kind: RpcOutcomeKind.ProtocolViolation,
        code: TenantMoveErrorCode.UnknownTarget,
      });
    });

    it('opens the account of a tenant that identity has just placed in its directory', async () => {
      const tenantId = ids.next().toString();

      const placed = await app.internal().invoke(
        BillingTenantDirectoryRpcs.tenantDirectoryPlace,
        {
          tenantId,
          region: ProvisionedService.REGION,
          groups: [ProvisionedService.GROUPS[0]],
          dedicated: false,
        },
        tenantId,
      );
      const opened = await app
        .internal()
        .invoke(OpenAccountRpc, { tenantId, ownerUserId: OWNER });

      expect(placed.kind).toBe(RpcOutcomeKind.Success);
      expect(opened).toMatchObject({
        kind: RpcOutcomeKind.Success,
        value: { tenantId, status: SubscriptionStatus.Trialing },
      });
      await expect(
        app.internal().invoke(SummarizeUsageRpc, { tenantId }, tenantId),
      ).resolves.toMatchObject({
        kind: RpcOutcomeKind.Success,
        value: {
          tenantId,
          subscription: { status: SubscriptionStatus.Trialing },
          openInvoices: [],
        },
      });
      await expect(
        app.servers
          .shards()[0]
          .rows(`SELECT 1 FROM subscriptions WHERE tenant_id = '${tenantId}'`),
      ).resolves.toHaveLength(1);
    });

    it('describes where its directory routes a placed tenant, and a null placement for an unknown one', async () => {
      const tenantId = ids.next().toString();
      const unknown = ids.next().toString();
      await app.internal().invoke(
        BillingTenantDirectoryRpcs.tenantDirectoryPlace,
        {
          tenantId,
          region: ProvisionedService.REGION,
          groups: [ProvisionedService.GROUPS[0]],
          dedicated: false,
        },
        tenantId,
      );

      const placed = await app
        .internal()
        .invoke(BillingTenantDirectoryDescribeRpc, { tenantId });
      const missing = await app
        .internal()
        .invoke(BillingTenantDirectoryDescribeRpc, { tenantId: unknown });

      expect(placed).toMatchObject({
        kind: RpcOutcomeKind.Success,
        value: {
          tenantId,
          placement: {
            region: ProvisionedService.REGION,
            status: TenantPlacementStatus.Active,
            dedicated: false,
            shards: [{ instance: expect.any(String) }],
          },
        },
      });
      expect(missing).toMatchObject({
        kind: RpcOutcomeKind.Success,
        value: { tenantId: unknown, placement: null },
      });
    });
  },
);
