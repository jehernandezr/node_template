import { DurationMs } from '@platform/kernel';
import { FixedClock } from '@platform/kernel/test-utils';
import {
  ApprovalRequest,
  type ApprovalRequestState,
} from '../../approval-request.ts';
import { ApprovalStatus } from '../../approval-status.enum.ts';

/** Pending requests for a transfer, opened at the instant of `FixedClock` and expiring a day later. */
export class ApprovalRequestSamples {
  /**
   * A pending transfer request.
   * @param id Its id.
   * @param expiresInMs How long until it expires.
   * @returns The request.
   */
  static pending(id: string, expiresInMs = DurationMs.Day): ApprovalRequest {
    const at = new FixedClock().now();
    const state: ApprovalRequestState = {
      id,
      action: 'transfers.send',
      subject: 'Transfer to supplier',
      amountMinor: 1_000_000,
      payload: { to: 'supplier' },
      makerId: 'maker',
      requiredApprovals: 2,
      permission: 'transfers:approve',
      approvals: [],
      status: ApprovalStatus.Pending,
      reason: null,
      requestedAt: at,
      expiresAt: new Date(at.getTime() + expiresInMs),
      decidedAt: null,
      version: 1,
    };
    return ApprovalRequest.open(state);
  }
}
