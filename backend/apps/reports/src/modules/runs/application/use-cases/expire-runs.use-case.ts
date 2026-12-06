import { TenantFanOut } from '@platform/persistence';
import { Injectable } from '@nestjs/common';
import { Clock, DurationMs, type JobContext } from '@platform/kernel';
import { ReportsDefaults } from '../../../../shared/constants/reports-defaults.constants.js';
import { ReportResultStore } from '../../domain/ports/report-result-store.js';
import { ReportRunMaintenance } from '../../domain/ports/report-run-maintenance.js';
import { ExecuteRunUseCase } from './execute-run.use-case.js';

/**
 * Marks as expired the runs whose result passed `REPORTS_RESULT_TTL_DAYS` and deletes that result, and fails with
 * `REPORTS.RUN.TIMED_OUT` the queued or running runs that nothing wrote for `runDeadlineMinutes`, such as one whose
 * command went to the dead-letter queue after its retries. Repeating it changes nothing already expired or failed. A
 * result that could not be deleted is no longer delivered (the run is expired) and is deleted on a later run, and a run
 * that could not be failed is tried again on the next run; both failures are logged and reported to the run.
 */
@Injectable()
export class ExpireRunsUseCase {
  constructor(
    private readonly maintenance: ReportRunMaintenance,
    private readonly results: ReportResultStore,
    private readonly fanOut: TenantFanOut,
    private readonly executeRun: ExecuteRunUseCase,
    private readonly clock: Clock,
  ) {}

  /**
   * Expires the results past their time to live and fails the runs past their deadline, in every shard.
   * @param context Run of the job that asked for it: its signal stops between runs and each failed run is reported
   *   to it.
   */
  async execute(context?: JobContext): Promise<void> {
    await this.expireResults(context);
    await this.failStalledRuns(context);
  }

  private async expireResults(context?: JobContext): Promise<void> {
    const pending = await this.maintenance.pendingDiscards();
    const expired = await this.maintenance.expireBefore(this.clock.now());
    await this.fanOut.each(
      [...pending, ...expired],
      (run) => run.tenantId,
      (run) => this.results.discard(run.runId),
      context,
      {
        message: 'expired report result not discarded',
        detailsOf: (run) => ({ runId: run.runId }),
      },
    );
  }

  private async failStalledRuns(context?: JobContext): Promise<void> {
    const cutoff = new Date(
      this.clock.now().getTime() -
        ReportsDefaults.runDeadlineMinutes * DurationMs.Minute,
    );
    await this.fanOut.each(
      await this.maintenance.stalledBefore(cutoff),
      (run) => run.tenantId,
      async (run) => {
        await this.executeRun.abandon(run.tenantId, run.runId, run.version);
      },
      context,
      {
        message: 'stalled report run not failed',
        detailsOf: (run) => ({ runId: run.runId }),
      },
    );
  }
}
