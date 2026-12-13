import { Injectable } from '@nestjs/common';
import { IdGenerator } from '@platform/kernel';
import {
  EntityQueries,
  RepositoryKit,
  TenantIsolatedRepository,
} from '@platform/persistence';
import {
  BackfillProgress,
  type Backfill,
  type BackfillSource,
} from '../ports/backfill-progress.ts';
import { ProjectionBackfillEntity } from './entities/projection-backfill.entity.ts';

/** `BackfillProgress` over `proj_backfills` in the tenant's shard, one row per source. */
@Injectable()
export class TypeOrmBackfillProgress
  extends TenantIsolatedRepository
  implements BackfillProgress
{
  constructor(
    kit: RepositoryKit,
    private readonly ids: IdGenerator,
  ) {
    super(kit);
  }

  async find(source: BackfillSource): Promise<Backfill> {
    const tenantId = this.tenantId();
    const row = await this.readPrimary((manager) =>
      manager.findOneBy(ProjectionBackfillEntity, { tenantId, source }),
    );
    return row === null
      ? { completed: false }
      : {
          completed: row.completed,
          ...(row.cursor === null ? {} : { cursor: row.cursor }),
        };
  }

  async save(source: BackfillSource, backfill: Backfill): Promise<void> {
    const tenantId = this.tenantId();
    await this.write((manager) =>
      EntityQueries.upsert(
        manager,
        ProjectionBackfillEntity,
        {
          id: this.ids.next().toString(),
          tenantId,
          source,
          cursor: backfill.cursor ?? null,
          completed: backfill.completed,
        },
        {
          conflict: ['tenantId', 'source'],
          overwrite: ['cursor', 'completed'],
        },
      ),
    );
  }
}
