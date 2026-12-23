import { FailureKind, PlatformError } from '@platform/kernel';
import { ApprovalErrorCode } from './approval-error-code.enum.ts';

/** Error of `@platform/approvals`. Only a concurrent change is worth retrying, after reading the request again. */
export class ApprovalError extends PlatformError {
  override readonly code: ApprovalErrorCode;

  private constructor(
    code: ApprovalErrorCode,
    message: string,
    failureKind: FailureKind = FailureKind.Permanent,
  ) {
    super(message, {
      failureKind,
      retryable: failureKind !== FailureKind.Permanent,
    });
    this.code = code;
  }

  /**
   * The policy has no rule for an action.
   * @param action The action.
   * @returns The error.
   */
  static unknownAction(action: string): ApprovalError {
    return new ApprovalError(
      ApprovalErrorCode.UnknownAction,
      `no approval rule for ${action}`,
    );
  }

  /**
   * No request has the id.
   * @param requestId The id.
   * @returns The error.
   */
  static unknownRequest(requestId: string): ApprovalError {
    return new ApprovalError(
      ApprovalErrorCode.UnknownRequest,
      `no approval request ${requestId}`,
    );
  }

  /**
   * The maker tried to decide on their own request.
   * @param requestId The request.
   * @returns The error.
   */
  static selfApproval(requestId: string): ApprovalError {
    return new ApprovalError(
      ApprovalErrorCode.SelfApproval,
      `the maker cannot decide on ${requestId}`,
    );
  }

  /**
   * The approver lacks the permission of the request's tier.
   * @param requestId The request.
   * @param permission The permission it needs.
   * @returns The error.
   */
  static missingPermission(
    requestId: string,
    permission: string,
  ): ApprovalError {
    return new ApprovalError(
      ApprovalErrorCode.MissingPermission,
      `deciding on ${requestId} needs ${permission}`,
    );
  }

  /**
   * The approver already approved.
   * @param requestId The request.
   * @returns The error.
   */
  static duplicateApproval(requestId: string): ApprovalError {
    return new ApprovalError(
      ApprovalErrorCode.DuplicateApproval,
      `already approved ${requestId}`,
    );
  }

  /**
   * The request is no longer pending.
   * @param requestId The request.
   * @param status Its status.
   * @returns The error.
   */
  static alreadyDecided(requestId: string, status: string): ApprovalError {
    return new ApprovalError(
      ApprovalErrorCode.AlreadyDecided,
      `${requestId} is ${status}`,
    );
  }

  /**
   * The request ran out of time before gathering its approvals.
   * @param requestId The request.
   * @returns The error.
   */
  static expired(requestId: string): ApprovalError {
    return new ApprovalError(ApprovalErrorCode.Expired, `${requestId} expired`);
  }

  /**
   * Someone other than the maker tried to cancel.
   * @param requestId The request.
   * @returns The error.
   */
  static notMaker(requestId: string): ApprovalError {
    return new ApprovalError(
      ApprovalErrorCode.NotMaker,
      `only the maker cancels ${requestId}`,
    );
  }

  /**
   * The action was marked run before approval.
   * @param requestId The request.
   * @param status Its status.
   * @returns The error.
   */
  static notApproved(requestId: string, status: string): ApprovalError {
    return new ApprovalError(
      ApprovalErrorCode.NotApproved,
      `${requestId} is ${status}, not approved`,
    );
  }

  /**
   * The request changed since it was read.
   * @param requestId The request.
   * @returns The error.
   */
  static concurrentChange(requestId: string): ApprovalError {
    return new ApprovalError(
      ApprovalErrorCode.ConcurrentChange,
      `${requestId} changed while it was being decided`,
      FailureKind.Transient,
    );
  }
}
