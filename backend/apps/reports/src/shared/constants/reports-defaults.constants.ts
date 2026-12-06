import { Pagination } from '@contracts/platform';

/** reports default values. */
export const ReportsDefaults = {
  maxResultBytes: 1_000_000,
  resultTtlDays: 30,
  erasureGraceDays: 7,
  pageSize: 20,
  /**
   * Minutes a queued or running run may go without a write before the expiry job fails it. Each attempt of the
   * `reports-runs` command writes the run as it starts, and the queue delivers the next attempt within its visibility
   * timeout plus its longest backoff, so a run the queue still retries is written again well before the deadline. A
   * computation longer than the visibility timeout is delivered again anyway. A run that waits in a queue backlog
   * longer than the deadline is failed, and the client asks for it again.
   */
  runDeadlineMinutes: 60,
  /** Task changes per page when backfilling a tenant's projections. */
  backfillPageSize: Pagination.maxLimit,
  /** Pages one run backfills per tenant: each call fits in the budget of an internal call. */
  backfillPagesPerRun: 10,
  /**
   * Who remains as requester of a deleted user's runs: a valid UUIDv7 that the
   * `IdGenerator` never emits (its timestamp is zero).
   */
  erasedRequester: {
    userId: '00000000-0000-7000-8000-000000000000',
    homeTenantId: '00000000-0000-7000-8000-000000000000',
  },
} as const;
