import type { IdGenerator } from '@platform/kernel';
import { LongJobPlacement } from './long-job-placement.enum.ts';
import { LongJobStatus } from './long-job-status.enum.ts';
import {
  LongJobs,
  type LongJobProgress,
  type LongJobRecord,
  type LongJobRequest,
} from './long-jobs.ts';

/** Long jobs in the process, for `local` without a database and for tests; they do not survive a restart. */
export class InMemoryLongJobs extends LongJobs {
  private static readonly FINISHED: ReadonlySet<LongJobStatus> = new Set([
    LongJobStatus.Succeeded,
    LongJobStatus.Failed,
    LongJobStatus.Cancelled,
  ]);

  private readonly jobs = new Map<string, LongJobRecord>();

  /** @param ids Generator of the job ids. */
  constructor(private readonly ids: IdGenerator) {
    super();
  }

  override start(request: LongJobRequest, at: Date): Promise<string> {
    const key = request.key ?? null;
    const open =
      key === null
        ? undefined
        : [...this.jobs.values()].find(
            (job) =>
              job.key === key && !InMemoryLongJobs.FINISHED.has(job.status),
          );
    if (open !== undefined) {
      return Promise.resolve(open.jobId);
    }
    const jobId = this.ids.next().toString();
    this.jobs.set(jobId, {
      jobId,
      kind: request.kind,
      key,
      payload: request.payload,
      status: LongJobStatus.Queued,
      placement: request.placement ?? LongJobPlacement.Worker,
      progress: { done: 0, total: null },
      checkpoint: null,
      attempts: 0,
      cancelRequested: false,
      lastError: null,
      createdAt: at,
      heartbeatAt: null,
      finishedAt: null,
    });
    return Promise.resolve(jobId);
  }

  override find(jobId: string): Promise<LongJobRecord | null> {
    return Promise.resolve(this.jobs.get(jobId) ?? null);
  }

  override recent(limit: number): Promise<LongJobRecord[]> {
    return Promise.resolve(
      [...this.jobs.values()]
        .sort((a, b) => (a.jobId < b.jobId ? 1 : a.jobId > b.jobId ? -1 : 0))
        .slice(0, limit),
    );
  }

  override cancel(jobId: string, at: Date): Promise<boolean> {
    const job = this.jobs.get(jobId);
    if (job === undefined || InMemoryLongJobs.FINISHED.has(job.status)) {
      return Promise.resolve(false);
    }
    this.jobs.set(
      jobId,
      job.status === LongJobStatus.Queued
        ? { ...job, status: LongJobStatus.Cancelled, finishedAt: at }
        : { ...job, cancelRequested: true },
    );
    return Promise.resolve(true);
  }

  override claim(at: Date, staleBefore: Date): Promise<LongJobRecord | null> {
    const next = [...this.jobs.values()]
      .filter(
        (job) =>
          job.status === LongJobStatus.Queued ||
          (job.status === LongJobStatus.Running &&
            (job.heartbeatAt?.getTime() ?? 0) < staleBefore.getTime()),
      )
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())[0];
    if (next === undefined) {
      return Promise.resolve(null);
    }
    const claimed = {
      ...next,
      status: LongJobStatus.Running,
      attempts: next.attempts + 1,
      heartbeatAt: at,
    };
    this.jobs.set(next.jobId, claimed);
    return Promise.resolve(claimed);
  }

  override report(
    jobId: string,
    progress: LongJobProgress,
    checkpoint: unknown,
    at: Date,
  ): Promise<void> {
    this.update(jobId, (job) => ({
      ...job,
      progress,
      checkpoint: checkpoint === undefined ? job.checkpoint : checkpoint,
      heartbeatAt: at,
    }));
    return Promise.resolve();
  }

  override heartbeat(
    jobIds: readonly string[],
    at: Date,
  ): Promise<readonly string[]> {
    for (const jobId of jobIds) {
      this.update(jobId, (job) => ({ ...job, heartbeatAt: at }));
    }
    return Promise.resolve(
      jobIds.filter((jobId) => this.jobs.get(jobId)?.cancelRequested === true),
    );
  }

  override release(jobId: string, error: string | null): Promise<void> {
    this.update(jobId, (job) => ({
      ...job,
      status: LongJobStatus.Queued,
      heartbeatAt: null,
      lastError: error ?? job.lastError,
    }));
    return Promise.resolve();
  }

  override finish(
    jobId: string,
    status: LongJobStatus,
    error: string | null,
    at: Date,
  ): Promise<void> {
    this.update(jobId, (job) => ({
      ...job,
      status,
      lastError: error ?? job.lastError,
      finishedAt: at,
    }));
    return Promise.resolve();
  }

  override purgeFinished(before: Date): Promise<void> {
    for (const [jobId, job] of this.jobs) {
      if (job.finishedAt !== null && job.finishedAt < before) {
        this.jobs.delete(jobId);
      }
    }
    return Promise.resolve();
  }

  private update(
    jobId: string,
    change: (job: LongJobRecord) => LongJobRecord,
  ): void {
    const job = this.jobs.get(jobId);
    if (job !== undefined) {
      this.jobs.set(jobId, change(job));
    }
  }
}
