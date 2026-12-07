import { SagaDirectory, type SagaDirectoryEntry } from '@platform/saga';
import type { CatalogDataSource } from '@platform/persistence';
import { SagaDirectoryEntity } from './saga-directory.entity.ts';

/** `SagaDirectory` over `saga_directory` in the catalog. Recording the same saga twice keeps the first entry. */
export class TypeOrmSagaDirectory extends SagaDirectory {
  /**
   * @param catalog Catalog database.
   */
  constructor(private readonly catalog: CatalogDataSource) {
    super();
  }

  override async record(entry: SagaDirectoryEntry): Promise<void> {
    const dataSource = await this.catalog.get();
    await dataSource
      .createQueryBuilder()
      .insert()
      .into(SagaDirectoryEntity)
      .values({ ...entry })
      .orIgnore()
      .execute();
  }

  override async find(sagaId: string): Promise<SagaDirectoryEntry | undefined> {
    const dataSource = await this.catalog.get();
    const runner = dataSource.createQueryRunner('master');
    try {
      const row = await runner.manager.findOneBy(SagaDirectoryEntity, {
        sagaId,
      });
      return row === null
        ? undefined
        : {
            sagaId: row.sagaId,
            type: row.type,
            tenantId: row.tenantId,
            requestedBy: row.requestedBy,
          };
    } finally {
      await runner.release();
    }
  }
}
