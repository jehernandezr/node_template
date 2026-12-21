import { DurationMs, type Clock } from '@platform/kernel';
import {
  JobRunLog,
  type JobRunRecord,
  type JobRunResult,
  type JobTrigger,
} from '@platform/scheduling';
import { LessThan } from 'typeorm';
import type { CatalogEntityManagers } from '../database/catalog-entity-managers.ts';
import { JobRunEntity } from '../entities/job-run.entity.ts';

/** `JobRunLog` over the `job_runs` table of the service catalog. Each write also drops the runs past the retention. */
export class TypeOrmJobRunLog extends JobRunLog {
  /**
   * @param catalog Managers of the catalog.
   * @param clock Time the retention counts from.
   */
  constructor(
    private readonly catalog: CatalogEntityManagers,
    private readonly clock: Clock,
  ) {
    super();
  }

  override async record(run: JobRunRecord): Promise<void> {
    const cutoff = new Date(
      this.clock.now().getTime() - JobRunLog.RETENTION_DAYS * DurationMs.Day,
    );
    await this.catalog.write(async (manager) => {
      await manager.insert(JobRunEntity, { ...run });
      await manager.delete(JobRunEntity, { startedAt: LessThan(cutoff) });
    });
  }

  override async recent(
    job: string | null,
    limit: number,
  ): Promise<readonly JobRunRecord[]> {
    const rows = await this.catalog.read((manager) =>
      manager.find(JobRunEntity, {
        where: job === null ? {} : { job },
        order: { startedAt: 'DESC' },
        take: limit,
      }),
    );
    return rows.map((row) => ({
      runId: row.runId,
      job: row.job,
      trigger: row.trigger as JobTrigger,
      result: row.result as JobRunResult,
      startedAt: row.startedAt,
      finishedAt: row.finishedAt,
      failedItems: row.failedItems,
      error: row.error,
    }));
  }
}
