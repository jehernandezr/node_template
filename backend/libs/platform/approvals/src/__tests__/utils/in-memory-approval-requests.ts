import { ApprovalRequest } from '../../approval-request.ts';
import { ApprovalRequests } from '../../approval-requests.ts';
import { ApprovalStatus } from '../../approval-status.enum.ts';
import { ApprovalError } from '../../errors/approval-error.ts';

/** Requests of one tenant kept in memory as snapshots, with the version check of a real store. */
export class InMemoryApprovalRequests extends ApprovalRequests {
  private readonly stored = new Map<string, ApprovalRequest>();

  override async insert(request: ApprovalRequest): Promise<void> {
    this.stored.set(
      request.snapshot().id,
      ApprovalRequest.rehydrate(request.snapshot()),
    );
  }

  override async find(requestId: string): Promise<ApprovalRequest | null> {
    const request = this.stored.get(requestId);
    return request === undefined
      ? null
      : ApprovalRequest.rehydrate(request.snapshot());
  }

  override async update(request: ApprovalRequest): Promise<void> {
    const state = request.snapshot();
    const current = this.stored.get(state.id);
    if (current === undefined || current.snapshot().version !== state.version) {
      throw ApprovalError.concurrentChange(state.id);
    }
    this.stored.set(
      state.id,
      ApprovalRequest.rehydrate({ ...state, version: state.version + 1 }),
    );
  }

  override async due(
    at: Date,
    limit: number,
  ): Promise<readonly ApprovalRequest[]> {
    return [...this.stored.values()]
      .filter((request) => {
        const state = request.snapshot();
        return state.status === ApprovalStatus.Pending && state.expiresAt <= at;
      })
      .sort(
        (a, b) =>
          a.snapshot().expiresAt.getTime() - b.snapshot().expiresAt.getTime(),
      )
      .slice(0, limit)
      .map((request) => ApprovalRequest.rehydrate(request.snapshot()));
  }
}
