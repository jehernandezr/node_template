import type { ErasedReportRuns } from '@contracts/reports';
import {
  ReportRunMaintenance,
  type StalledRun,
  type TenantRun,
} from '../../domain/ports/report-run-maintenance.js';

/** Maintenance that answers with fixed stalled runs, expires nothing and records the cutoffs it was asked for. */
export class StalledRunsMaintenance extends ReportRunMaintenance {
  readonly cutoffs: Date[] = [];

  /**
   * @param stalled The runs `stalledBefore` returns.
   */
  constructor(private readonly stalled: readonly StalledRun[]) {
    super();
  }

  override async expireBefore(): Promise<readonly TenantRun[]> {
    return [];
  }

  override async pendingDiscards(): Promise<readonly TenantRun[]> {
    return [];
  }

  override async stalledBefore(cutoff: Date): Promise<readonly StalledRun[]> {
    this.cutoffs.push(cutoff);
    return this.stalled;
  }

  override async replaceRequester(): Promise<ErasedReportRuns[]> {
    return [];
  }

  override async restoreRequester(): Promise<number> {
    return 0;
  }
}
