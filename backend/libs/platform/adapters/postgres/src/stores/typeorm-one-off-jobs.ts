import type { IdGenerator } from '@platform/kernel';
import {
  OneOffJobStatus,
  OneOffJobs,
  type OneOffJobRecord,
  type OneOffJobRequest,
} from '@platform/scheduling';
import { LessThan, LessThanOrEqual } from 'typeorm';
import type { CatalogEntityManagers } from '../database/catalog-entity-managers.ts';
import { OneOffJobEntity } from '../entities/one-off-job.entity.ts';

/** `OneOffJobs` over the `one_off_jobs` table of the service catalog. */
export class TypeOrmOneOffJobs extends OneOffJobs {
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

  override scheduleOnce(request: OneOffJobRequest): Promise<string> {
    const key = request.key ?? null;
    return this.catalog.write(async (manager) => {
      const pending =
        key === null
          ? null
          : await manager.findOneBy(OneOffJobEntity, {
              key,
              status: OneOffJobStatus.Pending,
            });
      const jobId = pending?.jobId ?? this.ids.next().toString();
      await manager.save(OneOffJobEntity, {
        jobId,
        kind: request.kind,
        key,
        payload: request.payload,
        dueAt: request.at,
        attempts: 0,
        status: OneOffJobStatus.Pending,
        lastError: null,
        finishedAt: null,
      });
      return jobId;
    });
  }

  override async cancel(key: string): Promise<boolean> {
    const result = await this.catalog.write((manager) =>
      manager.delete(OneOffJobEntity, {
        key,
        status: OneOffJobStatus.Pending,
      }),
    );
    return (result.affected ?? 0) > 0;
  }

  override async due(
    now: Date,
    limit: number,
  ): Promise<readonly OneOffJobRecord[]> {
    const rows = await this.catalog.readPrimary((manager) =>
      manager.find(OneOffJobEntity, {
        where: { status: OneOffJobStatus.Pending, dueAt: LessThanOrEqual(now) },
        order: { dueAt: 'ASC' },
        take: limit,
      }),
    );
    return rows.map((row) => ({
      jobId: row.jobId,
      kind: row.kind,
      key: row.key,
      payload: row.payload,
      dueAt: row.dueAt,
      attempts: row.attempts,
      status: row.status,
      lastError: row.lastError,
    }));
  }

  override async complete(jobId: string, at: Date): Promise<void> {
    await this.catalog.write((manager) =>
      manager.update(
        OneOffJobEntity,
        { jobId },
        { status: OneOffJobStatus.Done, finishedAt: at },
      ),
    );
  }

  override async retry(
    jobId: string,
    error: string,
    retryAt: Date,
  ): Promise<void> {
    await this.catalog.write(async (manager) => {
      await manager.increment(OneOffJobEntity, { jobId }, 'attempts', 1);
      await manager.update(
        OneOffJobEntity,
        { jobId },
        { lastError: error, dueAt: retryAt },
      );
    });
  }

  override async fail(jobId: string, error: string, at: Date): Promise<void> {
    await this.catalog.write(async (manager) => {
      await manager.increment(OneOffJobEntity, { jobId }, 'attempts', 1);
      await manager.update(
        OneOffJobEntity,
        { jobId },
        { status: OneOffJobStatus.Failed, lastError: error, finishedAt: at },
      );
    });
  }

  override async purgeFinished(before: Date): Promise<void> {
    await this.catalog.write((manager) =>
      manager.delete(OneOffJobEntity, { finishedAt: LessThan(before) }),
    );
  }
}
