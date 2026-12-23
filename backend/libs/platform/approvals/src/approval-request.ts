import { ApprovalStatus } from './approval-status.enum.ts';
import { ApprovalError } from './errors/approval-error.ts';

/** A person deciding on a request, with the permissions they hold in the tenant. */
export interface Approver {
  readonly userId: string;
  readonly permissions: readonly string[];
}

/** One approval a request gathered. */
export interface ApprovalVote {
  readonly approverId: string;
  readonly at: Date;
}

/**
 * A request as stored. `payload` is what the action runs with; `version` grows with each change so two decisions taken
 * at once cannot both be saved.
 */
export interface ApprovalRequestState {
  readonly id: string;
  readonly action: string;
  readonly subject: string;
  readonly amountMinor: number | null;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly makerId: string;
  readonly requiredApprovals: number;
  readonly permission: string;
  readonly approvals: readonly ApprovalVote[];
  readonly status: ApprovalStatus;
  readonly reason: string | null;
  readonly requestedAt: Date;
  readonly expiresAt: Date;
  readonly decidedAt: Date | null;
  readonly version: number;
}

/**
 * An action waiting for its approvers (maker-checker). The maker never decides on it; each approver holds the tier's
 * permission and counts once; it is approved when it gathers the approvals its tier requires, unless it expires,
 * is rejected by one approver or is cancelled by its maker first.
 */
export class ApprovalRequest {
  private constructor(private state: ApprovalRequestState) {}

  /**
   * Opens a request; one that needs no approvals is approved at once.
   * @param state The new request, pending and without approvals.
   * @returns The request.
   */
  static open(state: ApprovalRequestState): ApprovalRequest {
    return new ApprovalRequest(
      state.requiredApprovals === 0
        ? {
            ...state,
            status: ApprovalStatus.Approved,
            decidedAt: state.requestedAt,
          }
        : state,
    );
  }

  /**
   * Rebuilds a stored request.
   * @param state As stored.
   * @returns The request.
   */
  static rehydrate(state: ApprovalRequestState): ApprovalRequest {
    return new ApprovalRequest(state);
  }

  /**
   * The request as it is now.
   * @returns Its state.
   */
  snapshot(): ApprovalRequestState {
    return this.state;
  }

  /**
   * Whether a pending request has reached its expiry.
   * @param at Now.
   * @returns True when it can only expire.
   */
  isDue(at: Date): boolean {
    return (
      this.state.status === ApprovalStatus.Pending && at >= this.state.expiresAt
    );
  }

  /**
   * Adds an approval, approving the request when it has enough.
   * @param approver Who approves.
   * @param at When.
   * @throws ApprovalError When it is not pending, has expired, or the approver is the maker, lacks the permission or
   * already approved.
   */
  approve(approver: Approver, at: Date): void {
    this.checkDecider(approver, at);
    if (
      this.state.approvals.some((vote) => vote.approverId === approver.userId)
    ) {
      throw ApprovalError.duplicateApproval(this.state.id);
    }
    const approvals = [
      ...this.state.approvals,
      { approverId: approver.userId, at },
    ];
    const approved = approvals.length >= this.state.requiredApprovals;
    this.state = {
      ...this.state,
      approvals,
      status: approved ? ApprovalStatus.Approved : ApprovalStatus.Pending,
      decidedAt: approved ? at : null,
    };
  }

  /**
   * Rejects the request; one approver's rejection is final.
   * @param approver Who rejects.
   * @param reason Why.
   * @param at When.
   * @throws ApprovalError Under the same rules as `approve`.
   */
  reject(approver: Approver, reason: string, at: Date): void {
    this.checkDecider(approver, at);
    this.state = {
      ...this.state,
      status: ApprovalStatus.Rejected,
      reason,
      decidedAt: at,
    };
  }

  /**
   * Withdraws the request.
   * @param userId Who withdraws it; only its maker can.
   * @param at When.
   * @throws ApprovalError `NOT_MAKER` or `ALREADY_DECIDED`.
   */
  cancel(userId: string, at: Date): void {
    if (userId !== this.state.makerId) {
      throw ApprovalError.notMaker(this.state.id);
    }
    this.checkPending();
    this.state = {
      ...this.state,
      status: ApprovalStatus.Cancelled,
      decidedAt: at,
    };
  }

  /**
   * Expires a pending request whose time ran out.
   * @param at Now.
   * @returns Whether it expired.
   */
  expire(at: Date): boolean {
    if (!this.isDue(at)) {
      return false;
    }
    this.state = {
      ...this.state,
      status: ApprovalStatus.Expired,
      decidedAt: at,
    };
    return true;
  }

  /**
   * Records that the action ran, so it never runs twice.
   * @throws ApprovalError `NOT_APPROVED` unless the request is approved.
   */
  markExecuted(): void {
    if (this.state.status !== ApprovalStatus.Approved) {
      throw ApprovalError.notApproved(this.state.id, this.state.status);
    }
    this.state = { ...this.state, status: ApprovalStatus.Executed };
  }

  private checkDecider(approver: Approver, at: Date): void {
    this.checkPending();
    if (this.isDue(at)) {
      throw ApprovalError.expired(this.state.id);
    }
    if (approver.userId === this.state.makerId) {
      throw ApprovalError.selfApproval(this.state.id);
    }
    if (!approver.permissions.includes(this.state.permission)) {
      throw ApprovalError.missingPermission(
        this.state.id,
        this.state.permission,
      );
    }
  }

  private checkPending(): void {
    if (this.state.status !== ApprovalStatus.Pending) {
      throw ApprovalError.alreadyDecided(this.state.id, this.state.status);
    }
  }
}
