import { ShardScopes } from '@platform/persistence';
import { Injectable } from '@nestjs/common';
import {
  Clock,
  JobScheduleKind,
  ScheduledJob,
  type JobSchedule,
} from '@platform/kernel';
import { LoggerPort } from '@platform/observability';
import { ReportsDefaults } from '../../../shared/constants/reports-defaults.constants.js';
import { ReportsJob } from '../../../shared/enums/reports-job.enum.js';
import { ReportResultStore } from '../domain/report-result-store.js';
import { ReportRunMaintenance } from '../domain/report-run-maintenance.js';
import { ExecuteRun } from './execute-run.use-case.js';

/**
 * Marks as expired the runs whose result passed `REPORTS_RESULT_TTL_DAYS` and deletes that result, and fails with
 * `REPORTS.RUN.TIMED_OUT` the queued or running runs that nothing wrote for `runDeadlineMinutes`, such as one whose
 * command went to the dead-letter queue after its retries. It runs at a fixed minute of every hour in UTC, not
 * periodically from startup: with frequent deployments a one-day interval would never elapse. Repeating it changes
 * nothing already expired or failed. A result that could not be deleted is no longer delivered (the run is expired),
 * and a run that could not be failed is tried again on the next run; both failures are logged.
 */
@Injectable()
export class ExpireRunsJob extends ScheduledJob {
  readonly name = ReportsJob.ExpireRuns;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Cron,
    expression: '20 * * * *',
  };
  override readonly exclusive = true;
  private static readonly MINUTE_MS = 60_000;

  constructor(
    private readonly maintenance: ReportRunMaintenance,
    private readonly results: ReportResultStore,
    private readonly shard: ShardScopes,
    private readonly executeRun: ExecuteRun,
    private readonly clock: Clock,
    private readonly logger: LoggerPort,
  ) {
    super();
  }

  override async run(): Promise<void> {
    await this.expireResults();
    await this.failStalledRuns();
  }

  private async expireResults(): Promise<void> {
    for (const { tenantId, runId } of await this.maintenance.expireBefore(
      this.clock.now(),
    )) {
      try {
        await this.shard.inTenantShard(tenantId, () =>
          this.results.discard(runId),
        );
      } catch (error) {
        this.logger.error('expired report result not discarded', {
          tenantId,
          runId,
          error,
        });
      }
    }
  }

  private async failStalledRuns(): Promise<void> {
    const cutoff = new Date(
      this.clock.now().getTime() -
        ReportsDefaults.runDeadlineMinutes * ExpireRunsJob.MINUTE_MS,
    );
    for (const {
      tenantId,
      runId,
      version,
    } of await this.maintenance.stalledBefore(cutoff)) {
      try {
        await this.executeRun.abandon(tenantId, runId, version);
      } catch (error) {
        this.logger.error('stalled report run not failed', {
          tenantId,
          runId,
          error,
        });
      }
    }
  }
}
