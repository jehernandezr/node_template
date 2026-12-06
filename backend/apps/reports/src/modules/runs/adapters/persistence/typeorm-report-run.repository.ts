import { Injectable } from '@nestjs/common';
import {
  OptimisticLockError,
  RepositoryKit,
  TenantIsolatedRepository,
  UserErasures,
} from '@platform/persistence';
import type { EntityManager } from 'typeorm';
import {
  ReportRunRepository,
  type ReportRunPageRequest,
} from '../../domain/ports/report-run.repository.js';
import type { ReportRun } from '../../domain/report-run.js';
import { ReportRunEntity } from './entities/report-run.entity.js';
import { ReportRunMapper } from './report-run.mapper.js';

/** `ReportRunRepository` over `report_runs` in the tenant's shard. */
@Injectable()
export class TypeOrmReportRunRepository
  extends TenantIsolatedRepository
  implements ReportRunRepository
{
  constructor(
    kit: RepositoryKit,
    private readonly erasures: UserErasures,
  ) {
    super(kit);
  }

  insert(run: ReportRun): Promise<void> {
    return this.insertOwned(ReportRunEntity, ReportRunMapper.toRow(run));
  }

  async find(runId: string): Promise<ReportRun | undefined> {
    const tenantId = this.tenantId();
    const [run] = await this.readPrimary(async (manager) =>
      this.runsOf(
        manager,
        await manager.findBy(ReportRunEntity, { id: runId, tenantId }),
      ),
    );
    return run;
  }

  async update(run: ReportRun): Promise<ReportRun> {
    await this.updateOwned(ReportRunEntity, ReportRunMapper.toRow(run));
    const saved = await this.find(run.snapshot().id);
    if (saved === undefined) {
      throw new OptimisticLockError('report_runs', run.snapshot().version ?? 0);
    }
    return saved;
  }

  async page(request: ReportRunPageRequest): Promise<readonly ReportRun[]> {
    const tenantId = this.tenantId();
    return this.read(async (manager) => {
      const query = manager
        .createQueryBuilder(ReportRunEntity, 'run')
        .where('run.tenantId = :tenantId', { tenantId })
        .orderBy('run.id', 'DESC')
        .take(request.limit);
      if (request.type !== undefined) {
        query.andWhere('run.type = :type', { type: request.type });
      }
      if (request.status !== undefined) {
        query.andWhere('run.status = :status', { status: request.status });
      }
      if (request.afterId !== undefined) {
        query.andWhere('run.id < :afterId', { afterId: request.afterId });
      }
      return this.runsOf(manager, await query.getMany());
    });
  }

  /** Builds the runs of `rows`, with the requester hidden where it is marked erased in this shard. */
  private async runsOf(
    manager: EntityManager,
    rows: readonly ReportRunEntity[],
  ): Promise<ReportRun[]> {
    const erased = await this.erasures.erasedAmong(
      manager,
      rows.map((row) => row.requestedBy),
    );
    return rows.map((row) =>
      ReportRunMapper.toDomain(row, erased.has(row.requestedBy)),
    );
  }
}
