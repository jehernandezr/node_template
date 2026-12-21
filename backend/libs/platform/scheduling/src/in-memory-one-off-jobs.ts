import type { RandomSource } from '@platform/kernel';
import { OneOffJobStatus } from './one-off-job-status.enum.ts';
import {
  OneOffJobs,
  type OneOffJobRecord,
  type OneOffJobRequest,
} from './one-off-jobs.ts';

interface StoredJob {
  record: OneOffJobRecord;
  finishedAt: Date | null;
}

/** One-off jobs in the process, for `local` without a database and for tests; they do not survive a restart. */
export class InMemoryOneOffJobs extends OneOffJobs {
  private readonly jobs = new Map<string, StoredJob>();

  /** @param random Source of the job ids. */
  constructor(private readonly random: RandomSource) {
    super();
  }

  override async scheduleOnce(request: OneOffJobRequest): Promise<string> {
    const key = request.key ?? null;
    const pending =
      key === null
        ? undefined
        : [...this.jobs.values()].find(
            (job) =>
              job.record.key === key &&
              job.record.status === OneOffJobStatus.Pending,
          );
    const jobId =
      pending?.record.jobId ??
      Buffer.from(this.random.bytes(16)).toString('hex');
    this.jobs.set(jobId, {
      record: {
        jobId,
        kind: request.kind,
        key,
        payload: request.payload,
        dueAt: request.at,
        attempts: 0,
        status: OneOffJobStatus.Pending,
        lastError: null,
      },
      finishedAt: null,
    });
    return jobId;
  }

  override async cancel(key: string): Promise<boolean> {
    for (const [jobId, job] of this.jobs) {
      if (
        job.record.key === key &&
        job.record.status === OneOffJobStatus.Pending
      ) {
        this.jobs.delete(jobId);
        return true;
      }
    }
    return false;
  }

  override async due(
    now: Date,
    limit: number,
  ): Promise<readonly OneOffJobRecord[]> {
    return [...this.jobs.values()]
      .map((job) => job.record)
      .filter(
        (record) =>
          record.status === OneOffJobStatus.Pending && record.dueAt <= now,
      )
      .sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime())
      .slice(0, limit);
  }

  override async complete(jobId: string, at: Date): Promise<void> {
    this.update(jobId, { status: OneOffJobStatus.Done }, at);
  }

  override async retry(
    jobId: string,
    error: string,
    retryAt: Date,
  ): Promise<void> {
    const job = this.jobs.get(jobId);
    if (job !== undefined) {
      this.update(
        jobId,
        {
          attempts: job.record.attempts + 1,
          lastError: error,
          dueAt: retryAt,
        },
        null,
      );
    }
  }

  override async fail(jobId: string, error: string, at: Date): Promise<void> {
    const job = this.jobs.get(jobId);
    if (job !== undefined) {
      this.update(
        jobId,
        {
          status: OneOffJobStatus.Failed,
          attempts: job.record.attempts + 1,
          lastError: error,
        },
        at,
      );
    }
  }

  override async purgeFinished(before: Date): Promise<void> {
    for (const [jobId, job] of this.jobs) {
      if (job.finishedAt !== null && job.finishedAt < before) {
        this.jobs.delete(jobId);
      }
    }
  }

  /**
   * Every job, for the assertions of a test.
   * @returns The jobs in the order they were scheduled.
   */
  all(): readonly OneOffJobRecord[] {
    return [...this.jobs.values()].map((job) => job.record);
  }

  private update(
    jobId: string,
    change: Partial<OneOffJobRecord>,
    finishedAt: Date | null,
  ): void {
    const job = this.jobs.get(jobId);
    if (job !== undefined) {
      this.jobs.set(jobId, {
        record: { ...job.record, ...change },
        finishedAt: finishedAt ?? job.finishedAt,
      });
    }
  }
}
