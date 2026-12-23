import type { Clock, IdGenerator } from '@platform/kernel';
import type { ApprovalPolicy } from './approval-policy.ts';
import {
  ApprovalRequest,
  type ApprovalRequestState,
  type Approver,
} from './approval-request.ts';
import type { ApprovalRequests } from './approval-requests.ts';
import { ApprovalStatus } from './approval-status.enum.ts';
import { ApprovalError } from './errors/approval-error.ts';

/** What a maker asks for. */
export interface ActionRequest {
  readonly action: string;
  readonly subject: string;
  readonly amountMinor: number | null;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly makerId: string;
}

/**
 * Maker-checker for the tenant in scope: a maker asks for an action, the policy sets how many approvers and which
 * permission its amount needs, and approvers decide until it is approved, rejected, cancelled or expired. The action
 * itself is the service's: it runs it, usually as a saga, once a decision returns `Approved`, and calls `executed`.
 */
export class Approvals {
  /**
   * @param policy Tiers of each action.
   * @param requests Store of the tenant's requests.
   * @param ids Ids of the requests.
   * @param clock Time of the decisions.
   * @param ttlMs How long a request waits for its approvals.
   */
  constructor(
    private readonly policy: ApprovalPolicy,
    private readonly requests: ApprovalRequests,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly ttlMs: number,
  ) {}

  /**
   * Asks for an action.
   * @param request The action, its amount and who asks.
   * @returns The request: pending, or approved when its tier needs no approvals.
   * @throws ApprovalError `UNKNOWN_ACTION`.
   */
  async request(request: ActionRequest): Promise<ApprovalRequestState> {
    const requirement = this.policy.requirementFor(
      request.action,
      request.amountMinor,
    );
    const now = this.clock.now();
    const opened = ApprovalRequest.open({
      ...request,
      id: this.ids.next().toString(),
      requiredApprovals: requirement.approvals,
      permission: requirement.permission,
      approvals: [],
      status: ApprovalStatus.Pending,
      reason: null,
      requestedAt: now,
      expiresAt: new Date(now.getTime() + this.ttlMs),
      decidedAt: null,
      version: 1,
    });
    await this.requests.insert(opened);
    return opened.snapshot();
  }

  /**
   * Reads a request.
   * @param requestId Its id.
   * @returns The request, or `null`.
   */
  async find(requestId: string): Promise<ApprovalRequestState | null> {
    return (await this.requests.find(requestId))?.snapshot() ?? null;
  }

  /**
   * Approves a request.
   * @param requestId The request.
   * @param approver Who approves.
   * @returns The request, `Approved` once it has enough approvals.
   * @throws ApprovalError When the request or the approver cannot take the decision; an expired request is saved
   * as expired first.
   */
  approve(
    requestId: string,
    approver: Approver,
  ): Promise<ApprovalRequestState> {
    return this.decide(requestId, (request, at) =>
      request.approve(approver, at),
    );
  }

  /**
   * Turns a request down for good: one approver's rejection ends it.
   * @param requestId The request.
   * @param approver Who rejects.
   * @param reason Why.
   * @returns The rejected request.
   * @throws ApprovalError Under the same rules as `approve`.
   */
  reject(
    requestId: string,
    approver: Approver,
    reason: string,
  ): Promise<ApprovalRequestState> {
    return this.decide(requestId, (request, at) =>
      request.reject(approver, reason, at),
    );
  }

  /**
   * Withdraws a request.
   * @param requestId The request.
   * @param userId Who withdraws it, its maker.
   * @returns The cancelled request.
   * @throws ApprovalError `NOT_MAKER` or `ALREADY_DECIDED`.
   */
  cancel(requestId: string, userId: string): Promise<ApprovalRequestState> {
    return this.decide(requestId, (request, at) => request.cancel(userId, at));
  }

  /**
   * Records that the approved action ran.
   * @param requestId The request.
   * @returns The executed request.
   * @throws ApprovalError `NOT_APPROVED`.
   */
  executed(requestId: string): Promise<ApprovalRequestState> {
    return this.decide(requestId, (request) => request.markExecuted());
  }

  /**
   * Expires the pending requests whose time ran out, for a job of the service.
   * @param limit Most to expire in one call.
   * @returns How many expired.
   */
  async expireDue(limit: number): Promise<number> {
    const now = this.clock.now();
    let expired = 0;
    for (const request of await this.requests.due(now, limit)) {
      if (request.expire(now)) {
        await this.requests.update(request);
        expired += 1;
      }
    }
    return expired;
  }

  private async decide(
    requestId: string,
    decision: (request: ApprovalRequest, at: Date) => void,
  ): Promise<ApprovalRequestState> {
    const request = await this.requests.find(requestId);
    if (request === null) {
      throw ApprovalError.unknownRequest(requestId);
    }
    const now = this.clock.now();
    if (request.expire(now)) {
      await this.requests.update(request);
      throw ApprovalError.expired(requestId);
    }
    decision(request, now);
    await this.requests.update(request);
    return request.snapshot();
  }
}
