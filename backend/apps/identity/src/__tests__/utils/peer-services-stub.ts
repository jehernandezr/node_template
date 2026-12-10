import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  BillingErrorCode,
  CheckQuotaCall,
  CloseAccountCall,
  OpenAccountCall,
  SubscriptionStatus,
  type UsageMetric,
} from '@contracts/billing';
import {
  EraseNotificationsUserDataCall,
  RestoreNotificationsUserDataCall,
  NotificationChannel,
  NotificationsErrorCode,
  NotifyUserCall,
  WithdrawNotificationCall,
} from '@contracts/notifications';
import {
  EraseReportsUserDataCall,
  RestoreReportsUserDataCall,
} from '@contracts/reports';
import {
  EraseTasksUserDataCall,
  RestoreTasksUserDataCall,
} from '@contracts/tasks';
import { InternalApiRoute } from '@platform/internal-api';
import { CallOutcome } from '@platform/primitives';
import { TenantDirectoryFollowers } from '../../modules/tenants/index.ts';
import { ErasureHold } from './erasure-hold.ts';

/** What the plan of a tenant allows of a metric and what it already used. */
export interface StubQuota {
  readonly limit: number;
  readonly used: number;
}

type Input = Record<string, unknown> & {
  tenantId?: string;
  metric?: UsageMetric;
  notificationId?: string;
  user?: { userId: string };
};

/**
 * Fake billing, notifications, tasks and reports for identity: they answer the saga steps, the placements in their
 * directories and the quota checks, and record every call they receive. A tenant without a set quota has no
 * subscription.
 */
export class PeerServicesStub {
  readonly received: string[] = [];
  /** The tenants each directory has recorded, by the id of the call that places them. */
  readonly placed = new Map<string, Set<string>>();
  private readonly refused = new Set<string>();
  private readonly unwelcome = new Set<string>();
  private readonly holds = new Map<string, ErasureHold>();
  private readonly quotas = new Map<string, StubQuota>();
  private readonly unlimitedChecks = new Map<string, number>();
  private readonly server: Server = createServer((request, response) => {
    this.answer(request, response).catch((error: unknown) => {
      if (!response.headersSent) {
        response.writeHead(500);
      }
      response.end(String(error));
    });
  });

  /** Starts listening on a free local port. */
  async start(): Promise<void> {
    await new Promise<void>((resolve) =>
      this.server.listen(0, '127.0.0.1', resolve),
    );
  }

  /** Closes every connection and stops listening. */
  async stop(): Promise<void> {
    this.server.closeAllConnections();
    await new Promise<void>((resolve) => this.server.close(() => resolve()));
  }

  /**
   * The URLs of the four services, all pointing at this stub.
   * @returns The base URL of each service.
   */
  baseUrls(): Record<string, string> {
    const { port } = this.server.address() as AddressInfo;
    const url = `http://127.0.0.1:${port}`;
    return { billing: url, notifications: url, tasks: url, reports: url };
  }

  /**
   * Billing refuses the account of the tenants this user creates.
   * @param ownerUserId Owner whose tenants are refused.
   */
  refuseAccountsOf(ownerUserId: string): void {
    this.refused.add(ownerUserId);
  }

  /**
   * Notifications refuses for good the welcome of the tenants with this name.
   * @param tenantName Name of the tenants whose welcome fails.
   */
  refuseWelcomesTo(tenantName: string): void {
    this.unwelcome.add(tenantName);
  }

  /**
   * Holds the answer to the tasks erasure step of a user until the returned hold is released, so a test can act
   * while the deletion of that account is in flight.
   * @param userId User whose erasure is held.
   * @returns The hold.
   */
  holdErasureOf(userId: string): ErasureHold {
    const hold = new ErasureHold();
    this.holds.set(userId, hold);
    return hold;
  }

  /**
   * Sets the quota of a metric of the tenant, as if it had a subscription with that plan.
   * @param tenantId Tenant.
   * @param metric Metric.
   * @param quota Limit and usage.
   */
  limit(tenantId: string, metric: UsageMetric, quota: StubQuota): void {
    this.quotas.set(`${tenantId}:${metric}`, quota);
  }

  /**
   * The first `checks` checks of the metric answer that the tenant has no subscription, without a limit, and the
   * next ones answer with `quota`: so another member takes the last seat between two checks. An answer without a
   * subscription is not kept in the quota cache of the service, so the second check reaches this stub.
   * @param tenantId Tenant.
   * @param metric Metric.
   * @param quota Limit and usage after the first checks.
   * @param checks How many checks answer without a subscription.
   */
  fillAfter(
    tenantId: string,
    metric: UsageMetric,
    quota: StubQuota,
    checks: number,
  ): void {
    this.limit(tenantId, metric, quota);
    this.unlimitedChecks.set(`${tenantId}:${metric}`, checks);
  }

  private async answer(
    request: IncomingMessage,
    response: ServerResponse,
  ): Promise<void> {
    const chunks: Buffer[] = [];
    for await (const chunk of request) {
      chunks.push(chunk as Buffer);
    }
    const { input } = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
      input: Input;
    };
    const callId = decodeURIComponent(
      (request.url ?? '').split('/').at(-1) ?? '',
    );
    this.received.push(callId);
    await this.heldErasure(callId, input)?.arrive();
    response
      .writeHead(200, { 'content-type': 'application/json' })
      .end(
        JSON.stringify({ outcome: this.outcomeOf(request.url ?? '', input) }),
      );
  }

  private outcomeOf(path: string, input: Input): unknown {
    const tenantId = String(input.tenantId);
    const directory = this.directoryOf(path);
    if (directory !== null) {
      return this.answerDirectory(path, directory, tenantId);
    }
    switch (path) {
      case InternalApiRoute.pathOf(OpenAccountCall.id):
        return this.refused.has(String(input['ownerUserId']))
          ? CallOutcome.businessError(BillingErrorCode.PlanNotAvailable)
          : CallOutcome.success({
              tenantId,
              subscriptionId: tenantId,
              status: SubscriptionStatus.Trialing,
            });
      case InternalApiRoute.pathOf(CheckQuotaCall.id):
        return this.quotaOf(tenantId, input);
      case InternalApiRoute.pathOf(CloseAccountCall.id):
        return CallOutcome.success({ tenantId });
      case InternalApiRoute.pathOf(NotifyUserCall.id):
        return this.isUnwelcome(input)
          ? CallOutcome.businessError(
              NotificationsErrorCode.EmailTemplateUnknown,
            )
          : CallOutcome.success({
              notificationId: input.notificationId,
              channels: [NotificationChannel.InApp],
            });
      case InternalApiRoute.pathOf(WithdrawNotificationCall.id):
        return CallOutcome.success({
          notificationId: input.notificationId,
          withdrawn: true,
        });
      case InternalApiRoute.pathOf(EraseTasksUserDataCall.id):
      case InternalApiRoute.pathOf(EraseNotificationsUserDataCall.id):
      case InternalApiRoute.pathOf(EraseReportsUserDataCall.id):
        return CallOutcome.success({
          userId: input.user?.userId,
          erasedAt: new Date().toISOString(),
        });
      case InternalApiRoute.pathOf(RestoreTasksUserDataCall.id):
      case InternalApiRoute.pathOf(RestoreNotificationsUserDataCall.id):
      case InternalApiRoute.pathOf(RestoreReportsUserDataCall.id):
        return CallOutcome.success({
          userId: input.user?.userId,
          restored: true,
        });
      default:
        return CallOutcome.protocolViolation(`unexpected ${path}`);
    }
  }

  private isUnwelcome(input: Input): boolean {
    const parameters = (input['parameters'] ?? []) as Array<{
      value: string;
    }>;
    return parameters.some((parameter) => this.unwelcome.has(parameter.value));
  }

  private heldErasure(callId: string, input: Input): ErasureHold | null {
    if (callId !== EraseTasksUserDataCall.id) {
      return null;
    }
    const hold = this.holds.get(String(input.user?.userId));
    this.holds.delete(String(input.user?.userId));
    return hold ?? null;
  }

  /** The placement call of the directory a placement or removal call goes to. */
  private directoryOf(path: string): string | null {
    return (
      TenantDirectoryFollowers.ALL.find((follower) =>
        [follower.tenantDirectoryPlace, follower.tenantDirectoryRemove].some(
          (call) => InternalApiRoute.pathOf(call.id) === path,
        ),
      )?.tenantDirectoryPlace.id ?? null
    );
  }

  private answerDirectory(
    path: string,
    directory: string,
    tenantId: string,
  ): unknown {
    const tenants = this.placed.get(directory) ?? new Set<string>();
    this.placed.set(directory, tenants);
    if (path === InternalApiRoute.pathOf(directory)) {
      tenants.add(tenantId);
    } else {
      tenants.delete(tenantId);
    }
    return CallOutcome.success({ tenantId });
  }

  private quotaOf(tenantId: string, input: Input): unknown {
    const key = `${tenantId}:${String(input.metric)}`;
    const quota = this.quotas.get(key);
    const unlimited = this.unlimitedChecks.get(key) ?? 0;
    if (unlimited > 0) {
      this.unlimitedChecks.set(key, unlimited - 1);
    }
    if (quota === undefined || unlimited > 0) {
      return CallOutcome.businessError(BillingErrorCode.SubscriptionNotFound);
    }
    const requested = Number(input['requested'] ?? 1);
    return CallOutcome.success({
      metric: input.metric,
      ...quota,
      allowed: quota.used + requested <= quota.limit,
    });
  }
}
