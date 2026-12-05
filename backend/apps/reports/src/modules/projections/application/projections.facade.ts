import type {
  ActivityPoint,
  DeliveryPoint,
  InvoicePoint,
  StatusCount,
} from '../domain/projection-points.js';
import type { BucketedRange, ReportRange } from '../domain/report-range.js';

/** What `projections` offers the reports: aggregates over the projections of the tenant's shard. */
export abstract class ProjectionsFacade {
  /**
   * Aggregates how many tasks ended each status in the range, for the status report.
   * @param range Report range.
   * @returns One count per status.
   */
  abstract taskStatusCounts(
    range: ReportRange,
  ): Promise<readonly StatusCount[]>;
  /**
   * Counts the tasks created and done per bucket.
   * @param range Report range with its bucket.
   * @returns One point per bucket.
   */
  abstract taskActivity(
    range: BucketedRange,
  ): Promise<readonly ActivityPoint[]>;
  /**
   * Sums the invoices issued, paid and failed per bucket.
   * @param range Report range with its bucket.
   * @returns One point per bucket.
   */
  abstract invoiceSummary(
    range: BucketedRange,
  ): Promise<readonly InvoicePoint[]>;
  /**
   * Counts the notifications delivered per bucket.
   * @param range Report range with its bucket.
   * @returns One point per bucket.
   */
  abstract deliverySummary(
    range: BucketedRange,
  ): Promise<readonly DeliveryPoint[]>;
}
