import type { IdGenerator } from '@platform/kernel';
import {
  LongJobPlacement,
  LongJobStatus,
  LongJobs,
  type LongJobProgress,
  type LongJobRecord,
  type LongJobRequest,
} from '@platform/scheduling';
import { In, LessThan } from 'typeorm';
import type { CatalogEntityManagers } from '../database/catalog-entity-managers.ts';
import { LongJobEntity } from '../entities/long-job.entity.ts';

/** `LongJobs` over the `long_jobs` table of the service catalog; a claim skips the rows another worker locks. */
export class TypeOrmLongJobs extends LongJobs {
  private static readonly OPEN = [LongJobStatus.Queued, LongJobStatus.Running];

  /**
   * @param catalog Managers of the catalog.
   * @param ids Generator of the job ids.
   */
  constructor(
    private readonly catalog: CatalogEntityManagers,
    private readonly ids: IdGenerator,
  ) {
    super();
  }

  override start(request: LongJobRequest, at: Date): Promise<string> {
    const key = request.key ?? null;
    return this.catalog.write(async (manager) => {
      const open =
        key === null
          ? null
          : await manager.findOneBy(LongJobEntity, {
              key,
              status: In(TypeOrmLongJobs.OPEN),
            });
      if (open !== null) {
        return open.jobId;
      }
      const jobId = this.ids.next().toString();
      await manager.save(LongJobEntity, {
        jobId,
        kind: request.kind,
        key,
        payload: request.payload,
        status: LongJobStatus.Queued,
        placement: request.placement ?? LongJobPlacement.Worker,
        progressDone: 0,
        progressTotal: null,
        checkpoint: null,
        attempts: 0,
        cancelRequested: false,
        lastError: null,
        createdAt: at,
        heartbeatAt: null,
        finishedAt: null,
      });
      return jobId;
    });
  }

  override async find(jobId: string): Promise<LongJobRecord | null> {
    const row = await this.catalog.readPrimary((manager) =>
      manager.findOneBy(LongJobEntity, { jobId }),
    );
    return row === null ? null : TypeOrmLongJobs.recordOf(row);
  }

  override async recent(limit: number): Promise<LongJobRecord[]> {
    const rows = await this.catalog.readPrimary((manager) =>
      manager.find(LongJobEntity, { order: { jobId: 'DESC' }, take: limit }),
    );
    return rows.map((row) => TypeOrmLongJobs.recordOf(row));
  }

  override cancel(jobId: string, at: Date): Promise<boolean> {
    return this.catalog.write(async (manager) => {
      const queued = await manager.update(
        LongJobEntity,
        { jobId, status: LongJobStatus.Queued },
        { status: LongJobStatus.Cancelled, finishedAt: at },
      );
      if ((queued.affected ?? 0) > 0) {
        return true;
      }
      const running = await manager.update(
        LongJobEntity,
        { jobId, status: LongJobStatus.Running },
        { cancelRequested: true },
      );
      return (running.affected ?? 0) > 0;
    });
  }

  override claim(at: Date, staleBefore: Date): Promise<LongJobRecord | null> {
    return this.catalog.write(async (manager) => {
      const next = await manager
        .createQueryBuilder(LongJobEntity, 'job')
        .where('job.status = :queued', { queued: LongJobStatus.Queued })
        .orWhere('(job.status = :running AND job.heartbeatAt < :stale)', {
          running: LongJobStatus.Running,
          stale: staleBefore,
        })
        .orderBy('job.createdAt', 'ASC')
        .addOrderBy('job.jobId', 'ASC')
        .limit(1)
        .setLock('pessimistic_write')
        .setOnLocked('skip_locked')
        .getOne();
      if (next === null) {
        return null;
      }
      await manager.update(
        LongJobEntity,
        { jobId: next.jobId },
        {
          status: LongJobStatus.Running,
          attempts: next.attempts + 1,
          heartbeatAt: at,
        },
      );
      return TypeOrmLongJobs.recordOf({
        ...next,
        status: LongJobStatus.Running,
        attempts: next.attempts + 1,
        heartbeatAt: at,
      });
    });
  }

  override async report(
    jobId: string,
    progress: LongJobProgress,
    checkpoint: unknown,
    at: Date,
  ): Promise<void> {
    await this.catalog.write((manager) =>
      manager
        .createQueryBuilder()
        .update(LongJobEntity)
        .set({
          progressDone: progress.done,
          progressTotal: progress.total,
          heartbeatAt: at,
          ...(checkpoint === undefined
            ? {}
            : { checkpoint: () => 'CAST(:checkpoint AS jsonb)' }),
        })
        .where('job_id = :jobId AND status = :running', {
          jobId,
          running: LongJobStatus.Running,
        })
        .setParameter('checkpoint', JSON.stringify(checkpoint ?? null))
        .execute(),
    );
  }

  override heartbeat(
    jobIds: readonly string[],
    at: Date,
  ): Promise<readonly string[]> {
    return this.catalog.write(async (manager) => {
      await manager.update(
        LongJobEntity,
        { jobId: In([...jobIds]), status: LongJobStatus.Running },
        { heartbeatAt: at },
      );
      const cancelled = await manager.find(LongJobEntity, {
        select: { jobId: true },
        where: {
          jobId: In([...jobIds]),
          status: LongJobStatus.Running,
          cancelRequested: true,
        },
      });
      return cancelled.map((row) => row.jobId);
    });
  }

  override async release(jobId: string, error: string | null): Promise<void> {
    await this.catalog.write((manager) =>
      manager.update(
        LongJobEntity,
        { jobId, status: LongJobStatus.Running },
        {
          status: LongJobStatus.Queued,
          heartbeatAt: null,
          ...(error === null ? {} : { lastError: error }),
        },
      ),
    );
  }

  override async finish(
    jobId: string,
    status: LongJobStatus,
    error: string | null,
    at: Date,
  ): Promise<void> {
    await this.catalog.write((manager) =>
      manager.update(
        LongJobEntity,
        { jobId },
        {
          status,
          finishedAt: at,
          ...(error === null ? {} : { lastError: error }),
        },
      ),
    );
  }

  override async purgeFinished(before: Date): Promise<void> {
    await this.catalog.write((manager) =>
      manager.delete(LongJobEntity, { finishedAt: LessThan(before) }),
    );
  }

  private static recordOf(row: LongJobEntity): LongJobRecord {
    return {
      jobId: row.jobId,
      kind: row.kind,
      key: row.key,
      payload: row.payload,
      status: row.status,
      placement: row.placement,
      progress: { done: row.progressDone, total: row.progressTotal },
      checkpoint: row.checkpoint,
      attempts: row.attempts,
      cancelRequested: row.cancelRequested,
      lastError: row.lastError,
      createdAt: row.createdAt,
      heartbeatAt: row.heartbeatAt,
      finishedAt: row.finishedAt,
    };
  }
}
