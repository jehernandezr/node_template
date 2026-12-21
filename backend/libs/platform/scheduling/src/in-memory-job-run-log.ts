import { JobRunLog, type JobRunRecord } from './job-run-log.ts';

/** The run history in the process, for `local` without a database and for tests. It keeps the latest runs only. */
export class InMemoryJobRunLog extends JobRunLog {
  /** Most runs kept; the oldest go first. */
  static readonly CAPACITY = 1000;

  private readonly runs: JobRunRecord[] = [];

  override async record(run: JobRunRecord): Promise<void> {
    this.runs.push(run);
    this.runs.splice(0, this.runs.length - InMemoryJobRunLog.CAPACITY);
  }

  override async recent(
    job: string | null,
    limit: number,
  ): Promise<readonly JobRunRecord[]> {
    return this.runs
      .filter((run) => job === null || run.job === job)
      .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())
      .slice(0, limit);
  }
}
