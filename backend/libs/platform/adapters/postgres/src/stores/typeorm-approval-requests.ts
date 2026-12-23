import {
  ApprovalError,
  ApprovalRequest,
  type ApprovalRequestState,
  type ApprovalRequests,
  ApprovalStatus,
} from '@platform/approvals';
import {
  OptimisticLockError,
  TenantIsolatedRepository,
  type RepositoryKit,
} from '@platform/persistence';
import { LessThanOrEqual } from 'typeorm';
import { ApprovalRequestEntity } from '../entities/approval-request.entity.ts';

/**
 * `ApprovalRequests` over `approval_requests` of the tenant's shard. A decision is saved only at the version it was
 * read, so of two approvers deciding at once the second gets `CONCURRENT_CHANGE` and reads again.
 */
export class TypeOrmApprovalRequests
  extends TenantIsolatedRepository
  implements ApprovalRequests
{
  /**
   * @param kit Repository kit of the feature that registers the approval entities.
   */
  constructor(kit: RepositoryKit) {
    super(kit);
  }

  async insert(request: ApprovalRequest): Promise<void> {
    await this.insertOwned(
      ApprovalRequestEntity,
      TypeOrmApprovalRequests.rowOf(request.snapshot()),
    );
  }

  async find(requestId: string): Promise<ApprovalRequest | null> {
    const tenantId = this.tenantId();
    const row = await this.readPrimary((manager) =>
      manager.findOneBy(ApprovalRequestEntity, { id: requestId, tenantId }),
    );
    return row === null ? null : TypeOrmApprovalRequests.requestOf(row);
  }

  async update(request: ApprovalRequest): Promise<void> {
    const state = request.snapshot();
    try {
      await this.updateOwned(
        ApprovalRequestEntity,
        TypeOrmApprovalRequests.rowOf(state),
      );
    } catch (error) {
      if (error instanceof OptimisticLockError) {
        throw ApprovalError.concurrentChange(state.id);
      }
      throw error;
    }
  }

  async due(at: Date, limit: number): Promise<readonly ApprovalRequest[]> {
    const tenantId = this.tenantId();
    const rows = await this.readPrimary((manager) =>
      manager.find(ApprovalRequestEntity, {
        where: {
          tenantId,
          status: ApprovalStatus.Pending,
          expiresAt: LessThanOrEqual(at),
        },
        order: { expiresAt: 'ASC', id: 'ASC' },
        take: limit,
      }),
    );
    return rows.map((row) => TypeOrmApprovalRequests.requestOf(row));
  }

  private static rowOf(state: ApprovalRequestState): ApprovalRequestEntity {
    const row = new ApprovalRequestEntity();
    row.id = state.id;
    row.version = state.version;
    row.action = state.action;
    row.subject = state.subject;
    row.amountMinor = state.amountMinor;
    row.payload = { ...state.payload };
    row.makerId = state.makerId;
    row.requiredApprovals = state.requiredApprovals;
    row.permission = state.permission;
    row.approvals = state.approvals.map((vote) => ({
      approverId: vote.approverId,
      at: vote.at.toISOString(),
    }));
    row.status = state.status;
    row.reason = state.reason;
    row.requestedAt = state.requestedAt;
    row.expiresAt = state.expiresAt;
    row.decidedAt = state.decidedAt;
    return row;
  }

  private static requestOf(row: ApprovalRequestEntity): ApprovalRequest {
    return ApprovalRequest.rehydrate({
      id: row.id,
      action: row.action,
      subject: row.subject,
      amountMinor: row.amountMinor,
      payload: row.payload,
      makerId: row.makerId,
      requiredApprovals: row.requiredApprovals,
      permission: row.permission,
      approvals: row.approvals.map((vote) => ({
        approverId: vote.approverId,
        at: new Date(vote.at),
      })),
      status: row.status as ApprovalStatus,
      reason: row.reason,
      requestedAt: row.requestedAt,
      expiresAt: row.expiresAt,
      decidedAt: row.decidedAt,
      version: row.version ?? 1,
    });
  }
}
