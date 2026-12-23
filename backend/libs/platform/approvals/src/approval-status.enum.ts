/** Where an approval request stands. Only `Pending` takes decisions; only `Approved` lets the action run. */
export enum ApprovalStatus {
  Pending = 'pending',
  Approved = 'approved',
  Rejected = 'rejected',
  Cancelled = 'cancelled',
  Expired = 'expired',
  Executed = 'executed',
}
