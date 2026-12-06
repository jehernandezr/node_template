import { Injectable } from '@nestjs/common';
import { ReportsErrorCode, type ReportRunDetail } from '@contracts/reports';
import { ReportsError } from '../../../../shared/errors/reports.error.js';
import { ReportResultStore } from '../../domain/ports/report-result-store.js';
import { ReportRunRepository } from '../../domain/ports/report-run.repository.js';
import { RunViews } from '../run-views.js';

/** One run of a tenant, with its result once it is ready. */
@Injectable()
export class GetRunUseCase {
  constructor(
    private readonly runs: ReportRunRepository,
    private readonly results: ReportResultStore,
  ) {}

  /**
   * Reads one run with its result when ready.
   * @param runId Run to read.
   * @returns The run detail.
   * @throws ReportsError `REPORTS.RUN.NOT_FOUND`.
   */
  async execute(runId: string): Promise<ReportRunDetail> {
    const run = await this.runs.find(runId);
    if (run === undefined) {
      throw new ReportsError(ReportsErrorCode.RunNotFound);
    }
    const result = run.isReady() ? await this.results.load(runId) : undefined;
    return RunViews.detail(run.snapshot(), result);
  }
}
