import type { ApprovalRequest } from './approval-request.ts';

/** Store of the approval requests of the tenant in scope. */
export abstract class ApprovalRequests {
  /**
   * Stores a new request.
   * @param request The request, at version 1.
   */
  abstract insert(request: ApprovalRequest): Promise<void>;

  /**
   * Reads a request.
   * @param requestId Its id.
   * @returns The request, or `null` when there is none.
   */
  abstract find(requestId: string): Promise<ApprovalRequest | null>;

  /**
   * Saves a decided request and moves its version forward.
   * @param request The request at the version it was read.
   * @throws ApprovalError `CONCURRENT_CHANGE` when it changed since it was read.
   */
  abstract update(request: ApprovalRequest): Promise<void>;

  /**
   * Pending requests that expired, oldest expiry first.
   * @param at Now.
   * @param limit Most to return.
   * @returns The requests.
   */
  abstract due(at: Date, limit: number): Promise<readonly ApprovalRequest[]>;
}
