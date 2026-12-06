import type { ErasedReportRuns } from '@contracts/reports';
import {
  ReportRunMaintenance,
  type StalledRun,
  type TenantRun,
} from '../../domain/ports/report-run-maintenance.js';
import type { InMemoryResults } from './in-memory-results.js';

/** Maintenance whose runs expire once, and which finds again those whose result is still stored. */
export class ExpiringRunsMaintenance extends ReportRunMaintenance {
  private expiring: readonly TenantRun[];
  private readonly expired: TenantRun[] = [];

  /**
   * @param expiring The runs the first `expireBefore` expires.
   * @param results Where the results of the runs are stored.
   */
  constructor(
    expiring: readonly TenantRun[],
    private readonly results: InMemoryResults,
  ) {
    super();
    this.expiring = expiring;
  }

  override async expireBefore(): Promise<readonly TenantRun[]> {
    const now = this.expiring;
    this.expired.push(...now);
    this.expiring = [];
    return now;
  }

  override async pendingDiscards(): Promise<readonly TenantRun[]> {
    return this.expired.filter(({ runId }) => this.results.saved.has(runId));
  }

  override async stalledBefore(): Promise<readonly StalledRun[]> {
    return [];
  }

  override async replaceRequester(): Promise<ErasedReportRuns[]> {
    return [];
  }

  override async restoreRequester(): Promise<number> {
    return 0;
  }
}
