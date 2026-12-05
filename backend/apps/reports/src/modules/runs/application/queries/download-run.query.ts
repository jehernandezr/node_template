import { ShardScopes } from '@platform/persistence';
import { Injectable } from '@nestjs/common';
import {
  ReportsErrorCode,
  type ReportDownload,
  type ReportResult,
} from '@contracts/reports';
import { Clock } from '@platform/kernel';
import { ReportsError } from '../../../../shared/errors/reports.error.js';
import { ReportResultStore } from '../../domain/ports/report-result-store.js';
import { ReportRunRepository } from '../../domain/ports/report-run.repository.js';
import type { ReportRun } from '../../domain/report-run.js';
import { ReportFiles } from '../report-files.js';

/** The file of a ready run of a tenant, in the format it was asked in. */
@Injectable()
export class DownloadRunQuery {
  constructor(
    private readonly runs: ReportRunRepository,
    private readonly results: ReportResultStore,
    private readonly shard: ShardScopes,
    private readonly clock: Clock,
  ) {}

  /**
   * Reads the file of a ready run.
   * @param tenantId Tenant that owns the run.
   * @param runId Run to download.
   * @returns The file.
   * @throws ReportsError `REPORTS.RUN.NOT_FOUND`, `REPORTS.RUN.NOT_READY` or `REPORTS.RUN.EXPIRED`.
   */
  execute(tenantId: string, runId: string): Promise<ReportDownload> {
    return this.shard.inTenantShard(tenantId, async () => {
      const run = await this.runs.find(runId);
      if (run === undefined) {
        throw new ReportsError(ReportsErrorCode.RunNotFound);
      }
      run.assertReady(this.clock.now());
      return ReportFiles.of(run.snapshot(), await this.stored(run));
    });
  }

  /** @throws ReportsError `REPORTS.RUN.NOT_READY` if the run is ready but its result is gone. */
  private async stored(run: ReportRun): Promise<ReportResult> {
    const state = run.snapshot();
    const result = await this.results.load(state.id);
    if (result === undefined) {
      throw new ReportsError(ReportsErrorCode.RunNotReady, {
        status: state.status,
      });
    }
    return result;
  }
}
