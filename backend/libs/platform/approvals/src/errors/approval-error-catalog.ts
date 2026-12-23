import { defineErrorCatalog, ErrorSpecs } from '@contracts/platform';
import { ApprovalErrorCode } from './approval-error-code.enum.ts';

/**
 * Catalog of the `@platform/approvals` codes. What a maker or an approver did wrong is public, so the service can show
 * it; an action without a policy is the service's fault. A concurrent change can be retried after reading again.
 */
export const approvalErrorCatalog = defineErrorCatalog(ApprovalErrorCode, {
  [ApprovalErrorCode.UnknownAction]: ErrorSpecs.internal(
    500,
    false,
    'The approval policy has no rule for the action.',
  ),
  [ApprovalErrorCode.UnknownRequest]: ErrorSpecs.pub(
    404,
    false,
    'The approval request does not exist.',
  ),
  [ApprovalErrorCode.SelfApproval]: ErrorSpecs.pub(
    403,
    false,
    'The person who asked for the action cannot approve or reject it.',
  ),
  [ApprovalErrorCode.MissingPermission]: ErrorSpecs.pub(
    403,
    false,
    'The approver lacks the permission the amount of the action requires.',
  ),
  [ApprovalErrorCode.DuplicateApproval]: ErrorSpecs.pub(
    409,
    false,
    'The approver already approved the request.',
  ),
  [ApprovalErrorCode.AlreadyDecided]: ErrorSpecs.pub(
    409,
    false,
    'The request is no longer pending.',
  ),
  [ApprovalErrorCode.Expired]: ErrorSpecs.pub(
    409,
    false,
    'The request expired before it gathered its approvals.',
  ),
  [ApprovalErrorCode.NotMaker]: ErrorSpecs.pub(
    403,
    false,
    'Only the person who asked for the action can cancel it.',
  ),
  [ApprovalErrorCode.NotApproved]: ErrorSpecs.pub(
    409,
    false,
    'The action can only run once the request is approved.',
  ),
  [ApprovalErrorCode.ConcurrentChange]: ErrorSpecs.pub(
    409,
    true,
    'Someone decided on the request at the same time; read it again.',
  ),
});
